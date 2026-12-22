import { getContext, onMount, setContext, untrack } from "svelte";
import { SvelteSet } from "svelte/reactivity";
import { Chord, chordsByNotes, createChordMapKey } from "#lib/chords.ts";
import { hasAdjacentWhiteKeys, intervals, keysMatch, type Device } from "#lib/midi.ts";
import { settings } from "#lib/svelte/stores.svelte.ts";
import { getToaster } from "./toast";

type CaptureMode = "practice" | "tester";
type MidiCapture = { mode: CaptureMode; onMash?: () => void };

interface Context {
  pressedKeys: ReadonlySet<number>;
  focused: boolean;
  manuallyPaused: boolean;
  inputPaused: boolean;
  togglePause: () => void;
  captureMode: CaptureMode | undefined;
  navigationEnabled: boolean;
  hasConnectedInput: boolean;
  captureInput: (mode: CaptureMode, onMash?: () => void) => () => void;
  devices: Device[];
  deviceError: string;
  refreshDevices: () => Promise<void>;
  onDevSkip: (fn: () => void) => () => void;
  onNoteOn: (fn: (pitch: number) => void) => () => void;
  onChord: (chord: Chord, inversion: number | undefined, fn: () => void) => () => void;
}

const key = {};
export const midiMashKeyCount = 7;

export function initMidiContext(navigate: (notes: number[]) => void) {
  const pressedKeys = new SvelteSet<number>();
  const heldKeys = new Map<number, Set<number>>();
  const gestureNotes = new Set<number>();
  const skipListeners = new Set<() => void>();
  const noteListeners = new Set<(pitch: number) => void>();
  let noteOnCount = 0;
  const chordListeners = new Set<{
    chord: Chord;
    inversion: number | undefined;
    fn: () => void;
    firstNoteOn: number;
  }>();

  let focused = $state(true);
  let manuallyPaused = $state(false);
  const inputPaused = $derived(!focused || manuallyPaused);
  let capture = $state.raw<MidiCapture>();
  let testerNavigation = $state(false);
  const navigationEnabled = $derived(
    !inputPaused && (!capture || (capture.mode === "tester" && testerNavigation)),
  );
  let ignoreUntilReleased = false;
  let inputs = $state.raw<MIDIInput[]>([]);
  let access = $state.raw<MIDIAccess>();
  let deviceError = $state("");
  const activeInput = $derived(inputs.find(({ id }) => id === settings.current.midiDeviceId));
  const devices = $derived(inputs.map(({ id, name }) => ({ id, name: name ?? id })));

  const updateInputs = () => {
    inputs = Array.from(access?.inputs.values() ?? []).filter(
      (input) => input.state !== "disconnected",
    );
  };

  async function refreshDevices() {
    try {
      access ??= await navigator.requestMIDIAccess();
      updateInputs();
      deviceError = "";
    } catch {
      deviceError =
        "MIDI access is unavailable. Check your browser’s MIDI permissions and try again.";
      if (navigator.userAgent.includes("Firefox/")) {
        deviceError += " You may need to restart Firefox after connecting a MIDI device.";
      }
    }
  }

  const setCapture = (next?: MidiCapture) => {
    capture = next;
    // Keys held across a capture change belong to the interaction that started them.
    ignoreUntilReleased = heldKeys.size > 0;
  };

  const captureInput = (mode: CaptureMode, onMash?: () => void) => {
    const inputCapture = { mode, onMash };
    if (mode === "tester") testerNavigation = false;
    setCapture(inputCapture);
    return () => {
      if (capture === inputCapture) setCapture();
    };
  };

  const handleNote = (note: number, down: boolean, channel: number) => {
    if (inputPaused) return;
    if (down) {
      noteOnCount++;
      const channels = heldKeys.get(note) ?? new Set<number>();
      channels.add(channel);
      heldKeys.set(note, channels);
      gestureNotes.add(note);
      pressedKeys.add(note);
      if (
        capture &&
        !ignoreUntilReleased &&
        heldKeys.size >= midiMashKeyCount &&
        hasAdjacentWhiteKeys(heldKeys.keys(), midiMashKeyCount)
      ) {
        if (capture.mode === "tester") {
          testerNavigation = !testerNavigation;
          ignoreUntilReleased = true;
        } else {
          const { onMash } = capture;
          setCapture();
          onMash?.();
        }
      } else if (capture?.mode === "practice" && !ignoreUntilReleased) {
        // Deliver each attack in order, even when multiple notes arrive in one render.
        noteListeners.forEach((fn) => fn(note));
      }
      return;
    }

    const channels = heldKeys.get(note);
    if (!channels?.delete(channel) || channels.size) return;
    heldKeys.delete(note);
    pressedKeys.delete(note);
    if (heldKeys.size) return;

    const notes = Array.from(gestureNotes);
    gestureNotes.clear();
    if (ignoreUntilReleased) {
      ignoreUntilReleased = false;
      return;
    }

    if (navigationEnabled && (notes.length === 1 || notes.length === 2)) {
      navigate(notes);
    } else if (
      capture?.mode === "practice" &&
      import.meta.env.DEV &&
      createChordMapKey(notes) === "0,1,3"
    ) {
      skipListeners.forEach((fn) => fn());
    }
  };

  const handleMessage = ({ data }: MIDIMessageEvent) => {
    if (!data || data.length < 3) return;
    const [status, note, velocity] = data;
    const command = status & 0xf0;
    const channel = status & 0x0f;
    if (command === 0x90 || command === 0x80) {
      handleNote(note, command === 0x90 && velocity > 0, channel);
    }
  };

  onMount(() => {
    const blur = () => (focused = false);
    const updateFocus = () => (focused = !document.hidden && document.hasFocus());
    updateFocus();
    window.addEventListener("blur", blur);
    window.addEventListener("focus", updateFocus);
    document.addEventListener("visibilitychange", updateFocus);
    void refreshDevices();
    return () => {
      window.removeEventListener("blur", blur);
      window.removeEventListener("focus", updateFocus);
      document.removeEventListener("visibilitychange", updateFocus);
    };
  });

  $effect(() => {
    const midiAccess = access;
    midiAccess?.addEventListener("statechange", updateInputs);
    return () => midiAccess?.removeEventListener("statechange", updateInputs);
  });

  $effect(() => {
    if (!access) return;
    const nextId = activeInput?.id ?? inputs[0]?.id ?? null;
    if (settings.current.midiDeviceId !== nextId) settings.current.midiDeviceId = nextId;
  });

  $effect(() => {
    if (inputPaused) return;
    const input = activeInput;
    input?.addEventListener("midimessage", handleMessage);
    return () => {
      input?.removeEventListener("midimessage", handleMessage);
      // Discard incomplete shortcuts without treating held notes as released.
      heldKeys.clear();
      gestureNotes.clear();
      pressedKeys.clear();
      ignoreUntilReleased = false;
    };
  });

  $effect(() => {
    if (capture?.mode !== "practice") return;
    const chordKey = createChordMapKey(pressedKeys);
    const played = Array.from(pressedKeys).sort((a, b) => a - b);
    const keyIntervals = intervals(played);

    untrack(() => {
      chordListeners.forEach(({ chord, inversion, fn, firstNoteOn }) => {
        if (noteOnCount < firstNoteOn) return;
        if (inversion === undefined) {
          if (chordsByNotes.get(chordKey)?.includes(chord)) fn();
          return;
        }
        const expected = chord.inversion(inversion);
        if (played[0] % 12 === expected[0] && keysMatch(keyIntervals, intervals(expected))) fn();
      });
    });
  });

  if (import.meta.env.DEV) enableKeyboardMidiInput(handleNote, () => inputPaused);

  setContext<Context>(key, {
    pressedKeys,
    get focused() {
      return focused;
    },
    get manuallyPaused() {
      return manuallyPaused;
    },
    get inputPaused() {
      return inputPaused;
    },
    togglePause() {
      manuallyPaused = !manuallyPaused;
    },
    get captureMode() {
      return capture?.mode;
    },
    get navigationEnabled() {
      return navigationEnabled;
    },
    get hasConnectedInput() {
      return activeInput !== undefined;
    },
    captureInput,
    get devices() {
      return devices;
    },
    get deviceError() {
      return deviceError;
    },
    refreshDevices,
    onDevSkip: (fn) => {
      skipListeners.add(fn);
      return () => skipListeners.delete(fn);
    },
    onNoteOn: (fn) => {
      noteListeners.add(fn);
      return () => noteListeners.delete(fn);
    },
    onChord: (chord, inversion, fn) => {
      const listener = { chord, inversion, fn, firstNoteOn: noteOnCount + 1 };
      chordListeners.add(listener);
      return () => chordListeners.delete(listener);
    },
  });
}

export function getMidiContext(): Context {
  return getContext(key);
}

function enableKeyboardMidiInput(
  handleNote: (note: number, down: boolean, channel: number) => void,
  isPaused: () => boolean,
) {
  const { toaster } = getToaster();
  const midiKeys = "awsedftgyhujkolp;'";
  const held = new Set<number>();
  let sticky = false;

  function send(note: number, down: boolean) {
    if (down) held.add(note);
    else held.delete(note);
    handleNote(60 + note, down, 16);
  }

  function keyDown(event: KeyboardEvent) {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
    if (
      event.target instanceof HTMLElement &&
      event.target.closest("input, select, textarea, [contenteditable]")
    )
      return;
    const note = midiKeys.indexOf(event.key);
    if (note === -1) return;
    send(note, !sticky || !held.has(note));
    event.preventDefault();
  }

  function keyUp(event: KeyboardEvent) {
    if (
      event.target instanceof HTMLElement &&
      event.target.closest("input, select, textarea, [contenteditable]") &&
      event.key === "z"
    )
      return;
    if (event.key === "z") {
      sticky = !sticky;
      if (!sticky) held.forEach((note) => send(note, false));
      toaster.info({
        title: "midi keyboard",
        description: `sticky keys ${sticky ? "enabled" : "disabled"}`,
      });
    }
    const note = midiKeys.indexOf(event.key);
    if (!sticky && held.has(note)) send(note, false);
  }

  $effect(() => {
    if (isPaused()) return;
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);
    return () => {
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      held.clear();
    };
  });
}

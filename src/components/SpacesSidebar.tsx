import { configureSound, playSound, readSoundSettings, saveSoundSettings } from "../lib/sounds";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, Home, Maximize2, PanelRightClose, Save, Volume2, VolumeX, X } from "lucide-react";
import { PointerEvent, useEffect, useMemo, useState } from "react";
import {
  createSpace,
  deleteSpace as deleteStoredSpace,
  duplicateSpace,
  getActiveSpaceId,
  getSpaces,
  saveSpaces,
  setActiveSpaceId,
  updateSpace,
} from "../lib/storage";
import { nowIso } from "../lib/sourceMetadata";
import { Space } from "../types/space";
import { SpaceCanvas } from "./SpaceCanvas";
import { SpacesHome } from "./SpacesHome";
import { Button, IconButton } from "./ui";
import { ViewCanvasModal } from "./ViewCanvasModal";

type SaveState = "Save" | "Saving..." | "Saved";

export function SpacesSidebar() {
  const [sound, setSound] = useState({enabled:false,volume:0.35});
  const [soundOpen, setSoundOpen] = useState(false);
  useEffect(() => { void readSoundSettings().then(value => { setSound(value); configureSound(value.enabled,value.volume); }); }, []);
  const changeSound = (enabled:boolean, volume:number) => { setSound({enabled,volume}); saveSoundSettings(enabled,volume); if(enabled) playSound("tick"); };
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [activeSpace, setActiveSpace] = useState<Space | null>(null);
  const [screen, setScreen] = useState<"home" | "canvas">("home");
  const [saveState, setSaveState] = useState<SaveState>("Save");
  const [collapsed, setCollapsed] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const stored = typeof window !== "undefined" ? window.localStorage.getItem("spaces:sidebar-width") : null;
    const width = stored ? Number(stored) : 420;
    return Number.isFinite(width) ? Math.min(680, Math.max(400, width)) : 420;
  });

  useEffect(() => {
    window.localStorage.setItem("spaces:sidebar-width", String(sidebarWidth));
  }, [sidebarWidth]);

  const startResize = (event: PointerEvent<HTMLDivElement>) => {
    const startX = event.clientX;
    const startWidth = sidebarWidth;
    const move = (moveEvent: globalThis.PointerEvent) => {
      const next = Math.min(680, Math.max(400, startWidth - (moveEvent.clientX - startX)));
      setSidebarWidth(next);
    };
    const stop = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", stop);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", stop);
  };

  useEffect(() => {
    Promise.all([getSpaces(), getActiveSpaceId()]).then(([loaded, activeId]) => {
      setSpaces(loaded);
      const active = loaded.find((space) => space.id === activeId);
      if (active) {
        setActiveSpace(active);
        setScreen("canvas");
      }
    });
  }, []);

  const activeIsSaved = useMemo(
    () => Boolean(activeSpace && spaces.some((space) => space.id === activeSpace.id)),
    [activeSpace, spaces],
  );

  const persist = async (next: Space[]) => {
    setSpaces(next);
    await saveSpaces(next);
  };

  const openSpace = async (space: Space) => {
    playSound("open");
    setActiveSpace(space);
    setScreen("canvas");
    setSaveState("Saved");
    await setActiveSpaceId(space.id);
  };

  const createNew = async () => {
    playSound("open");
    const next = createSpace();
    setActiveSpace(next);
    setScreen("canvas");
    setSaveState("Save");
    await setActiveSpaceId(next.id);
  };

  const changeActive = (space: Space) => {
    setActiveSpace(space);
    setSaveState("Save");
    if (spaces.some((item) => item.id === space.id)) {
      const next = updateSpace(spaces, space);
      setSpaces(next);
      void saveSpaces(next).catch(error => { setSaveState("Save"); console.error("Unable to autosave Space", error); });
    }
  };

  const saveActive = async () => {
    if (!activeSpace) return;
    setSaveState("Saving...");
    const nextSpace = { ...activeSpace, updatedAt: nowIso() };
    const next = updateSpace(spaces, nextSpace);
    try { await persist(next); }
    catch (error) {
      setSaveState("Save");
      window.alert("Unable to save Space. Browser storage may be full. Remove large clips and try again.");
      return;
    }
    setActiveSpace(nextSpace);
    await setActiveSpaceId(nextSpace.id);
    setSaveState("Saved");
    playSound("save");
    setTimeout(() => {
      setScreen("home");
      setSaveState("Save");
    }, activeIsSaved ? 650 : 450);
  };

  const renameSpace = async (space: Space, title: string) => {
    const next = updateSpace(spaces, { ...space, title });
    await persist(next);
    if (activeSpace?.id === space.id) setActiveSpace({ ...activeSpace, title });
  };

  const removeSpace = async (space: Space) => {
    const next = deleteStoredSpace(spaces, space.id);
    await persist(next);
    if (activeSpace?.id === space.id) {
      setActiveSpace(null);
      setScreen("home");
      await setActiveSpaceId(null);
    }
  };

  const duplicate = async (space: Space) => {
    await persist([duplicateSpace(space), ...spaces]);
  };

  if (collapsed) {
    return (
      <button
        data-spaces-root
        onClick={() => { setCollapsed(false); playSound("open"); }}
        className="fixed right-3 top-1/2 z-[2147483644] flex -translate-y-1/2 items-center gap-2 rounded-md border border-[#23252a] bg-[#161718] px-3 py-2 text-[12px] font-medium tracking-[-0.01em] text-[#f7f8f8] shadow-[rgba(8,9,10,0.6)_0px_4px_32px_0px]"
      >
        <ChevronRight size={15} className="rotate-180 text-[#e4f222]" />
        Spaces
      </button>
    );
  }

  return (
    <>
      <motion.aside
        data-spaces-root
        initial={{ x: 40, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        className={`spaces-shell fixed right-2 top-2 z-[2147483644] flex h-[calc(100vh-16px)] flex-col overflow-hidden border-l border-[#23252a] bg-[#08090a] text-[#f7f8f8] shadow-[rgba(8,9,10,0.6)_0px_4px_32px_0px] transition ${
          dragActive ? "ring-2 ring-inset ring-[#5e6ad2]/50" : ""
        }`}
        style={{ width: sidebarWidth }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={() => setDragActive(false)}
      >
        <div
          className="absolute left-0 top-0 h-full w-2 cursor-col-resize bg-transparent"
          onPointerDown={startResize}
          title="Resize sidebar"
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(circle_at_top,rgba(94,106,210,0.12),transparent_55%)]" />
        <header className="spaces-header relative flex min-h-[68px] items-center gap-2 border-b border-[#23252a] bg-[#08090a] px-2 py-4 text-[#f7f8f8]">
          {screen === "canvas" ? (
            <IconButton label="Back to Spaces Home" onClick={() => setScreen("home")}>
              <Home size={16} />
            </IconButton>
          ) : (
            <div className="grid h-8 w-8 place-items-center rounded-md border border-[#23252a] bg-[#161718] text-[#e4f222]">
              <PanelRightClose size={17} />
            </div>
          )}

          {screen === "home" ? (
            <div>
              <h1 className="text-[26px] font-semibold leading-none tracking-[-0.02em] text-[#f7f8f8]">Spaces</h1>
              <p className="mt-1 text-[11px] font-normal text-[#8a8f98]">Your visual workspace</p>
            </div>
          ) : activeSpace ? (
            <input
              value={activeSpace.title}
              onChange={(event) => changeActive({ ...activeSpace, title: event.target.value })}
              className="min-w-0 flex-1 bg-transparent text-[17px] font-medium tracking-[-0.01em] text-[#f7f8f8] outline-none placeholder:text-[#8a8f98]"
              aria-label="Space title"
            />
          ) : null}

          <div className="ml-auto flex items-center gap-1.5">
            {screen === "canvas" && activeSpace ? (
              <>
                <Button variant="secondary" onClick={() => setModalOpen(true)} className="px-2.5">
                  <Maximize2 size={14} /> View Canvas
                </Button>
                <Button onClick={saveActive} className="px-2.5">
                  <Save size={14} /> {saveState}
                </Button>
              </>
            ) : null}
            <span className="spaces-version" title="Bencho-inspired build">V2</span>
            <IconButton label="Sound settings" onClick={() => setSoundOpen(v => !v)}>{sound.enabled ? <Volume2 size={16}/> : <VolumeX size={16}/>}</IconButton>
            {soundOpen && <div className="absolute right-3 top-16 z-50 w-48 rounded-xl border border-[#323334] bg-[#161718] p-3 shadow-xl">
              <label className="flex items-center justify-between text-xs">UI sounds <input type="checkbox" checked={sound.enabled} onChange={e => changeSound(e.target.checked,sound.volume)}/></label>
              <label className="mt-3 block text-xs">Volume <input className="mt-2 w-full" type="range" min="0" max="1" step="0.05" value={sound.volume} onChange={e => changeSound(sound.enabled,Number(e.target.value))}/></label>
            </div>}
            <IconButton label="Collapse Spaces" onClick={() => { playSound("close"); setCollapsed(true); }}>
              <X size={16} />
            </IconButton>
          </div>
        </header>

        <AnimatePresence mode="wait">
          {screen === "home" ? (
            <motion.div
              key="home"
              className="flex min-h-0 flex-1 flex-col bg-[#08090a] pt-4"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
            >
              <SpacesHome spaces={spaces} onCreate={createNew} onOpen={openSpace} onRename={renameSpace} onDuplicate={duplicate} onDelete={removeSpace} />
            </motion.div>
          ) : activeSpace ? (
            <motion.div
              key="canvas"
              className="flex min-h-0 flex-1 flex-col bg-[#08090a]"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
            >
              <SpaceCanvas space={activeSpace} onChange={changeActive} />
            </motion.div>
          ) : null}
        </AnimatePresence>
      </motion.aside>

      {modalOpen && activeSpace ? (
        <ViewCanvasModal
          space={activeSpace}
          onChange={changeActive}
          onClose={() => setModalOpen(false)}
        />
      ) : null}
    </>
  );
}

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { JETS } from "./aircraftMesh";
import { pilotTouch, mountGame, type GameApi, type Quality, type Screen } from "./runtime";

const MISSIONS = [
  {
    id: 0,
    name: "Ferry Check",
    text: "Launch from the coastal strip, capture three waypoints, and put the jet back on the runway.",
  },
  {
    id: 1,
    name: "Coastal Intercept",
    text: "Three bandits are already on the nose. Air start, sort the formation, and clear the coast.",
  },
  {
    id: 2,
    name: "Airfield Defense",
    text: "Strike aircraft are running on the field. Stop them before the base tally hits zero.",
  },
];

const btn =
  "min-h-11 rounded-md border border-line bg-panel px-4 py-3 font-display text-lg uppercase tracking-widest text-paper transition hover:border-amber hover:text-amber focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber";
const primary = "min-h-11 rounded-md bg-amber px-4 py-3 font-display text-lg uppercase tracking-widest text-ink transition hover:bg-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-paper";

export function AirDominion() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<GameApi | null>(null);
  const [screen, setScreen] = useState<Screen>("menu");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [webgpu, setWebgpu] = useState(false);
  const [jet, setJet] = useState(0);
  const [mission, setMission] = useState(1);
  const [quality, setQuality] = useState<Quality>("medium");
  const [metric, setMetric] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [result, setResult] = useState({ status: "win" as "win" | "fail", score: 0, kills: 0, time: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const hud = hudRef.current;
    if (!canvas || !hud) return;
    let dead = false;
    let api: GameApi | null = null;
    void mountGame({
      canvas,
      hud,
      cancelled: () => dead,
      onScreen: (next) => {
        if (!dead) setScreen(next);
      },
      onReady: (info) => {
        if (dead) return;
        setReady(true);
        setWebgpu(info.webgpu);
      },
      onError: (message) => {
        if (!dead) setError(message);
      },
      onResult: (status, score, kills, time) => {
        if (dead) return;
        setResult({ status, score, kills, time });
        setScreen("results");
      },
    })
      .then((created) => {
        if (dead) {
          created.destroy();
          return;
        }
        api = created;
        apiRef.current = created;
        created.setQuality("medium");
        created.setVolume(0.8);
      })
      .catch((err: unknown) => {
        if (!dead) setError(err instanceof Error ? err.message : "The simulator failed to start");
      });
    return () => {
      dead = true;
      api?.destroy();
    };
  }, []);

  const go = (next: Screen) => {
    apiRef.current?.setScreen(next);
    setScreen(next);
  };
  const launch = (air: boolean) => {
    apiRef.current?.launch(jet, mission, air);
    setScreen("flight");
  };

  const showHud = screen === "flight" || screen === "pause";

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-ink text-paper">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" />
      <div ref={hudRef} className={showHud ? "pointer-events-none absolute inset-0" : "pointer-events-none absolute inset-0 hidden"}>
        <Hud />
      </div>
      <div className="pointer-events-none absolute inset-0 flex flex-col">
        {error ? (
          <div className="pointer-events-auto m-4 max-w-lg rounded-md border border-alert bg-ink p-4 text-paper">
            <p className="font-display text-2xl tracking-wide text-alert">Graphics unavailable</p>
            <p className="mt-2 text-mist">{error}</p>
          </div>
        ) : null}

        {screen === "menu" && ready ? (
          <section className="pointer-events-auto m-4 flex max-w-md flex-col gap-4 rounded-md border border-line bg-ink/80 p-5 backdrop-blur-sm md:m-8">
            <p className="font-display text-sm tracking-widest text-amber">Coastal combat wing</p>
            <h1 className="font-display text-5xl leading-none tracking-widest sm:text-6xl">AIR DOMINION</h1>
            <p className="text-mist">
              Original fiction. A rate-command flight model in Rust, rendered here in WebGL2
              {webgpu ? " (WebGPU is present; this build stays on the WebGL2 path so the picture always comes up)." : "."}
            </p>
            <div className="grid gap-2">
              <button className={primary} onClick={() => launch(true)} type="button">
                Start
              </button>
              <button className={btn} onClick={() => go("hangar")} type="button">
                Hangar
              </button>
              <button className={btn} onClick={() => go("brief")} type="button">
                Missions
              </button>
              <button className={btn} onClick={() => go("settings")} type="button">
                Settings
              </button>
            </div>
            <p className="text-sm text-mist">A banks left, D banks right, W pulls the nose up. Shift is throttle.</p>
          </section>
        ) : null}

        {screen === "menu" && !ready && !error ? (
          <p className="pointer-events-none m-8 font-display text-3xl tracking-widest">AIR DOMINION</p>
        ) : null}

        {screen === "hangar" ? (
          <section className="pointer-events-auto m-4 flex w-full max-w-lg flex-col gap-3 self-end rounded-md border border-line bg-ink/85 p-4 md:m-8">
            <h2 className="font-display text-3xl tracking-widest">Hangar</h2>
            <div className="grid gap-2">
              {JETS.map((j) => (
                <button
                  key={j.id}
                  type="button"
                  className={j.id === jet ? primary : btn}
                  onClick={() => {
                    setJet(j.id);
                    apiRef.current?.select(j.id);
                  }}
                >
                  {j.name}
                  <span className="mt-1 block font-sans text-sm normal-case tracking-normal text-mist">{j.role}</span>
                </button>
              ))}
            </div>
            <JetCard id={jet} />
            <div className="grid grid-cols-2 gap-2">
              <button className={primary} type="button" onClick={() => launch(false)}>
                Cold start
              </button>
              <button className={btn} type="button" onClick={() => launch(true)}>
                Air start
              </button>
            </div>
            <button className={btn} type="button" onClick={() => go("menu")}>
              Back
            </button>
          </section>
        ) : null}

        {screen === "brief" ? (
          <section className="pointer-events-auto m-4 flex w-full max-w-lg flex-col gap-3 self-end rounded-md border border-line bg-ink/85 p-4 md:m-8">
            <h2 className="font-display text-3xl tracking-widest">Briefing</h2>
            {MISSIONS.map((m) => (
              <button key={m.id} type="button" className={m.id === mission ? primary : btn} onClick={() => setMission(m.id)}>
                {m.name}
              </button>
            ))}
            <p className="text-mist">{MISSIONS[mission]?.text}</p>
            <p className="text-sm text-amber">{JETS[jet]?.name}</p>
            <div className="grid grid-cols-2 gap-2">
              <button className={primary} type="button" onClick={() => launch(false)}>
                Cold start
              </button>
              <button className={btn} type="button" onClick={() => launch(true)}>
                Air start
              </button>
            </div>
            <button className={btn} type="button" onClick={() => go("menu")}>
              Back
            </button>
          </section>
        ) : null}

        {screen === "settings" ? (
          <section className="pointer-events-auto m-4 flex w-full max-w-lg flex-col gap-4 self-end rounded-md border border-line bg-ink/85 p-4 md:m-8">
            <h2 className="font-display text-3xl tracking-widest">Settings</h2>
            <div className="grid grid-cols-2 gap-2">
              {(["low", "medium", "high", "ultra"] as Quality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  className={q === quality ? primary : btn}
                  onClick={() => {
                    setQuality(q);
                    apiRef.current?.setQuality(q);
                  }}
                >
                  {q}
                </button>
              ))}
            </div>
            <label className="flex items-center justify-between gap-3 text-mist">
              Master volume
              <input
                className="w-40 accent-amber"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVolume(v);
                  apiRef.current?.setVolume(v);
                }}
              />
            </label>
            <button
              className={btn}
              type="button"
              onClick={() => {
                const next = !metric;
                setMetric(next);
                apiRef.current?.setUnits(next);
              }}
            >
              Units: {metric ? "metric" : "knots and feet"}
            </button>
            <p className="text-sm text-mist">
              Renderer WebGL2. Rust simulation via WebAssembly. {webgpu ? "WebGPU device detected." : "WebGPU not detected."} Drag the apron to orbit in the hangar.
            </p>
            <button className={primary} type="button" onClick={() => go("menu")}>
              Done
            </button>
          </section>
        ) : null}

        {screen === "pause" ? (
          <section className="pointer-events-auto m-auto flex w-72 flex-col gap-2 rounded-md border border-line bg-ink/90 p-4">
            <h2 className="font-display text-3xl tracking-widest">Hold</h2>
            <button className={primary} type="button" onClick={() => go("flight")}>
              Resume
            </button>
            <button className={btn} type="button" onClick={() => go("settings")}>
              Settings
            </button>
            <button className={btn} type="button" onClick={() => go("hangar")}>
              Hangar
            </button>
          </section>
        ) : null}

        {screen === "results" ? (
          <section className="pointer-events-auto m-auto flex w-full max-w-md flex-col gap-3 rounded-md border border-line bg-ink/90 p-5">
            <p className="font-display text-sm tracking-widest text-amber">{result.status === "win" ? "Debrief" : "Lost"}</p>
            <h2 className="font-display text-4xl tracking-widest">{result.status === "win" ? "Mission complete" : "Aircraft down"}</h2>
            <p className="hud-num text-mist">
              Score {Math.round(result.score)} · Kills {Math.round(result.kills)} · {Math.round(result.time)}s
            </p>
            <button className={primary} type="button" onClick={() => go("hangar")}>
              Return to hangar
            </button>
            <button className={btn} type="button" onClick={() => go("menu")}>
              Main menu
            </button>
          </section>
        ) : null}

        {screen === "flight" ? (
          <div className="pointer-events-auto mt-auto flex items-end justify-between gap-3 p-3 md:hidden">
            <Stick />
            <div className="flex flex-col gap-2">
              <HoldButton label="Thr+" onHold={(v) => (pilotTouch.throttleRate = v ? 1 : 0)} />
              <HoldButton label="Thr-" onHold={(v) => (pilotTouch.throttleRate = v ? -1 : 0)} />
              <HoldButton label="Gun" onHold={(v) => (pilotTouch.fire = v)} />
              <button className={btn} type="button" onClick={() => (pilotTouch.missile = 1)}>
                Fox
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}

function JetCard({ id }: { id: number }) {
  const j = JETS[id] ?? JETS[0];
  return (
    <div className="rounded-md border border-line p-3 text-sm text-mist">
      <p className="text-paper">{j.blurb}</p>
      <p className="mt-2 hud-num">
        {j.empty} empty · {j.thrust} · span {j.span} m · {j.stores}
      </p>
    </div>
  );
}

function Hud() {
  return (
    <>
      <div className="absolute left-4 top-4 max-w-sm">
        <p data-k="obj" className="font-display text-xl tracking-widest text-amber" />
        <p data-k="msg" className="mt-1 font-display text-2xl text-paper" />
      </div>
      <div className="absolute right-4 top-4 text-right">
        <p className="font-display text-sm tracking-widest text-mist">HDG</p>
        <p data-k="hdg" className="hud-num font-display text-4xl" />
        <p data-k="warn" className="mt-2 max-w-48 font-display text-lg tracking-widest text-alert" />
      </div>
      <div className="absolute left-4 top-28 grid gap-1">
        <Readout k="ias" label="IAS" />
        <Readout k="alt" label="ALT" />
        <Readout k="agl" label="AGL" />
        <Readout k="vs" label="VS" />
      </div>
      <div className="absolute right-4 top-28 grid gap-1 text-right">
        <Readout k="mach" label="MACH" />
        <Readout k="g" label="G" />
        <Readout k="aoa" label="AOA" />
        <Readout k="rpm" label="N1" />
        <Readout k="fuel" label="FUEL" />
        <Readout k="thr" label="THR" />
      </div>
      <p
        data-k="check"
        className="absolute bottom-16 left-1/2 hidden w-full max-w-xl -translate-x-1/2 px-4 text-center text-sm text-mist md:block"
      />
      <div data-k="ladder" className="absolute left-1/2 top-1/2 h-40 w-48">
        <div className="absolute left-0 right-0 top-1/2 h-px bg-amber" />
        <div className="absolute left-6 right-6 top-6 h-px bg-amber/70" />
        <div className="absolute left-6 right-6 bottom-6 h-px bg-amber/70" />
        <div className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 border border-amber" />
      </div>
      <div className="absolute bottom-4 left-4 flex gap-3 font-display tracking-widest">
        <span data-k="gear" className="text-amber" />
        <span data-k="flaps" />
        <span data-k="ab" className="text-alert" />
        <span>
          GUN <span data-k="ammo" className="hud-num" />
        </span>
        <span>
          MSL <span data-k="msl" className="hud-num" />
        </span>
        <span>
          CHF <span data-k="cms" className="hud-num" />
        </span>
      </div>
      <div className="absolute bottom-4 right-4 h-28 w-28 rounded-full border border-line">
        <i data-blip="0" className="absolute h-2 w-2 rounded-full bg-alert" />
        <i data-blip="1" className="absolute h-2 w-2 rounded-full bg-alert" />
        <i data-blip="2" className="absolute h-2 w-2 rounded-full bg-alert" />
        <i data-blip="3" className="absolute h-2 w-2 rounded-full bg-alert" />
        <p data-k="fps" className="absolute -bottom-6 right-0 w-72 text-right text-xs text-mist" />
      </div>
    </>
  );
}

function Readout({ k, label }: { k: string; label: string }) {
  return (
    <p className="font-display text-xl tracking-wide">
      <span className="mr-2 text-sm text-mist">{label}</span>
      <span data-k={k} className="hud-num" />
    </p>
  );
}

function Stick() {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1;
    const y = ((e.clientY - r.top) / r.height) * 2 - 1;
    pilotTouch.active = true;
    pilotTouch.roll = Math.max(-1, Math.min(1, x));
    pilotTouch.pitch = Math.max(-1, Math.min(1, y));
  };
  const end = () => {
    pilotTouch.active = false;
    pilotTouch.roll = 0;
    pilotTouch.pitch = 0;
  };
  return (
    <div
      ref={ref}
      className="h-36 w-36 touch-none rounded-full border border-line bg-ink/70"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e);
      }}
      onPointerUp={end}
      onPointerCancel={end}
    />
  );
}

function HoldButton({ label, onHold }: { label: string; onHold: (down: boolean) => void }) {
  return (
    <button
      type="button"
      className={btn}
      onPointerDown={() => onHold(true)}
      onPointerUp={() => onHold(false)}
      onPointerLeave={() => onHold(false)}
    >
      {label}
    </button>
  );
}

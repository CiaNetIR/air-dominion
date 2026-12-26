import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type ComponentType } from "react";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const [Game, setGame] = useState<ComponentType | null>(null);
  useEffect(() => {
    let dead = false;
    void import("@/game/AirDominion").then((m) => {
      if (!dead) setGame(() => m.AirDominion);
    });
    return () => {
      dead = true;
    };
  }, []);
  if (!Game) {
    return (
      <main className="flex h-dvh flex-col items-center justify-center gap-3 bg-ink text-paper">
        <p className="font-display text-5xl tracking-widest">AIR DOMINION</p>
        <p className="text-mist">Spooling the flight core</p>
      </main>
    );
  }
  return <Game />;
}

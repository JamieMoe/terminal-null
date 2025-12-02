"use client";

import { NavigationBar } from "@/components/NavigationBar";
import { LevelSelector } from "@/components/LevelSelector";

export default function GamePage() {
  return (
    <div className="min-h-screen bg-terminal-black">
      <NavigationBar />
      <div className="container mx-auto px-4 py-8">
        <LevelSelector />
      </div>
    </div>
  );
}


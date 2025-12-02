import { NavigationBar } from "@/components/NavigationBar";
import { GameLevelClient } from "./GameLevelClient";

export function generateStaticParams() {
  return Array.from({ length: 10 }, (_, i) => ({
    levelId: (i + 1).toString(),
  }));
}

export default async function GameLevelPage({
  params,
}: {
  params: Promise<{ levelId: string }>;
}) {
  const { levelId: levelIdStr } = await params;
  const levelId = Number(levelIdStr);

  if (isNaN(levelId)) {
    return (
      <div className="min-h-screen bg-terminal-black text-terminal-red p-8">
        Invalid level ID
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-terminal-black">
      <NavigationBar />
      <div className="container mx-auto px-4 py-8">
        <GameLevelClient levelId={levelId} />
      </div>
    </div>
  );
}


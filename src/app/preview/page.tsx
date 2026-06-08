"use client";

import LoadingScreen from "@/components/LoadingScreen";

export default function PreviewPage() {
  return (
    <main className="min-h-[100dvh] w-full flex flex-col items-center justify-center">
      <LoadingScreen
        title="GERANDO SUA FIGURINHA GOLD..."
        gifUrl="/loading-sticker.gif"
        longWait={true}
        startTime={Date.now()}
      />
    </main>
  );
}

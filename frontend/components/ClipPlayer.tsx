export type ClipPlayerProps = {
  clipUrl: string | null;
  clipId: string | null;
  loading: boolean;
};

export function ClipPlayer({ clipUrl, clipId, loading }: ClipPlayerProps) {
  return (
    <section className="flex flex-col gap-2">
      {clipUrl ? (
        <video
          key={clipUrl}
          src={clipUrl}
          controls
          autoPlay
          loop
          className="w-full rounded-lg bg-black"
        />
      ) : (
        <div className="flex aspect-video w-full items-center justify-center rounded-lg border border-dashed border-black/20 text-sm opacity-60 dark:border-white/25">
          {loading ? "Cutting a clip…" : "No clip yet"}
        </div>
      )}

      {clipId && (
        <p className="text-xs opacity-50">clip {clipId.slice(0, 8)}</p>
      )}
    </section>
  );
}

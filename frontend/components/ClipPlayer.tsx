import Image from "next/image";
import { formatTime } from "@/lib/format";

export type ClipPlayerProps = {
  clipUrl: string | null;
  clipId: string | null;
  duration: number;
  loading: boolean;
  jolly: boolean;
};

export function ClipPlayer({
  clipUrl,
  clipId,
  duration,
  loading,
  jolly,
}: ClipPlayerProps) {
  return (
    <section className="flex flex-col gap-2">
      <div className="relative">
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
          <div className="flex aspect-video w-full items-center justify-center rounded-lg border border-dashed border-cream/30 text-sm opacity-60">
            {loading ? "Cutting a clip…" : "No clip yet"}
          </div>
        )}

        {jolly && (
          <Image
            src="/xmas-hat.png"
            alt=""
            width={144}
            height={144}
            priority
            className="pointer-events-none absolute -right-4 -top-7 z-10 w-24 select-none drop-shadow-lg md:w-32"
          />
        )}
      </div>

      {clipId && (
        <p className="text-xs opacity-50">
          clip {clipId.slice(0, 8)}
          {duration > 0 ? ` · episode length ${formatTime(duration)}` : ""}
        </p>
      )}
    </section>
  );
}

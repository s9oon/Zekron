export type ClipPlayerProps = {
  videoUrl: string | null;
  clipId: string | null;
  loading: boolean;
};

export function ClipPlayer({ videoUrl, clipId, loading }: ClipPlayerProps) {
  if (!videoUrl) {
    return <div>{loading ? 'Cutting a clip…' : 'No clip yet'}</div>;
  }

  return (
    <video
      key={videoUrl}
      src={videoUrl}
      controls
      autoPlay
      data-clip-id={clipId ?? undefined}
    />
  );
}

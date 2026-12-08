import Image from "next/image";

/** The dala wordmark (D-060). `compact` shows only the sparkles on phones. The app is light-only (D-032). */
export function Logo({ height = 28, compact = false }: { height?: number; compact?: boolean }) {
  const width = Math.round((height * 414) / 174);
  return (
    <>
      {compact && (
        <Image src="/brand/dala-mark.svg" alt="dala" width={height} height={height} priority unoptimized className="sm:hidden" />
      )}
      <Image
        src="/brand/dala-logo.svg"
        alt="dala"
        width={width}
        height={height}
        priority
        unoptimized
        className={compact ? "hidden sm:block" : undefined}
      />
    </>
  );
}

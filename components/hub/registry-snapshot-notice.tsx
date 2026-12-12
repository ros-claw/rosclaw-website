export function RegistrySnapshotNotice({ date }: { date: string }) {
  return (
    <p role="status" className="mt-3 text-sm leading-relaxed text-white/65">
      Read-only catalog snapshot · <time dateTime={date}>{date}</time>
    </p>
  );
}

export function RegistrySnapshotNotice({ date }: { date: string }) {
  return (
    <p role="status" className="mt-5 max-w-xl border-l-2 border-amber-300/60 pl-3 text-sm leading-relaxed text-amber-100/85">
      Showing the <time dateTime={date}>{date}</time> read-only catalog snapshot while the live registry reconnects.
    </p>
  );
}

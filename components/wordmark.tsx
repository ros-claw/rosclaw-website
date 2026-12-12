import Link from "next/link";

export function Wordmark({ zh = false }: { zh?: boolean }) {
  return (
    <Link href={zh ? "/zh" : "/"} className="rc-mark" aria-label={zh ? "ROSClaw 首页" : "ROSClaw home"}>
      <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true" fill="currentColor">
        <path d="M17 2 4 9.5v16L17 33v-7.4l-6.6-3.8v-8.6l6.6-3.8zm6 0 13 7.5v16L23 33v-7.4l6.6-3.8v-8.6L23 9.4z" />
        <path d="m20 12.6 5 2.9v5.8l-5 2.9-5-2.9v-5.8zM17 35h6v3h-6z" />
      </svg>
      ROSClaw
    </Link>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowUpRight, ChevronDown, Github, Globe, Menu, X } from "lucide-react";
import { GITHUB_URL } from "@/content/shared";
import { previewPath } from "@/content/preview";
import { Wordmark } from "./wordmark";

const primary = [
  ["/robots", "Robots", "机器人"],
  ["/hub", "Hub", "资源中心"],
  ["/docs", "Docs", "文档"],
  ["/status", "Status", "版本状态"],
];

export function Navbar() {
  const path = usePathname();
  const zh = path === "/zh" || path.startsWith("/zh/");
  const platform = [
    [previewPath(zh), "Inside v1.5", "深入了解 1.5"],
    ["/runtime", "Runtime", "运行时"],
    ["/safety", "Safety", "执行安全"],
    ["/integrations", "Integrations", "集成"],
    ["/apps", "Apps", "应用"],
    ["/evidence", "Evidence", "验证记录"],
  ];
  const [mobile, setMobile] = useState(false);
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const dropdown = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMobile(false);
    setOpen(false);
    document.documentElement.lang = zh ? "zh-CN" : "en";
  }, [path, zh]);

  useEffect(() => {
    if (!mobile && !open) return;
    const prior = document.body.style.overflow;
    if (mobile) {
      document.body.style.overflow = "hidden";
      menu.current?.querySelector("a")?.focus();
    }
    function escape(e: globalThis.KeyboardEvent) {
      if (e.key !== "Escape") return;
      (mobile ? toggle : trigger).current?.focus();
      setOpen(false);
      setMobile(false);
    }
    function outside(e: PointerEvent) {
      if (!dropdown.current?.contains(e.target as Node)) setOpen(false);
    }
    function resize() {
      if (window.innerWidth >= 960) setMobile(false);
      else setOpen(false);
    }
    window.addEventListener("keydown", escape);
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", resize);
    return () => {
      document.body.style.overflow = prior;
      window.removeEventListener("keydown", escape);
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", resize);
    };
  }, [mobile, open]);

  function containFocus(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Tab") return;
    const links = menu.current?.querySelectorAll<HTMLElement>("a,button");
    if (!links?.length) return;
    const first = links[0], last = links[links.length - 1];
    if ((e.shiftKey && e.target === first) || (!e.shiftKey && e.target === last)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  }

  function link([href, en, cn]: string[]) {
    return (
      <Link key={href} href={href} prefetch={false} onClick={() => { setMobile(false); setOpen(false); }}
        aria-current={path === href ? "page" : undefined}
        className={path === href || path.startsWith(href + "/") ? "rc-current" : ""}>
        {zh ? cn : en}
      </Link>
    );
  }

  return (
    <header className="rc-header" lang={zh ? "zh-CN" : "en"}>
      <nav className="rc-width" aria-label={zh ? "主导航" : "Primary navigation"}>
        <Wordmark zh={zh} />
        <div className="rc-links">
          <div className="rc-drop" ref={dropdown}
            onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false); }}>
            <button type="button" ref={trigger} aria-controls="rc-platform" aria-expanded={open}
              onClick={() => setOpen(v => !v)}>
              {zh ? "平台" : "Platform"} <ChevronDown size={14} />
            </button>
            <div hidden={!open} id="rc-platform">{platform.map(link)}</div>
          </div>
          {primary.map(link)}
        </div>
        <div className="rc-actions">
          <Link className="rc-lang" href={path.endsWith("/flywheel") ? previewPath(!zh) : zh ? "/" : "/zh"}
            hrefLang={zh ? "en" : "zh-CN"}><Globe size={15} />{zh ? "EN" : "中文"}</Link>
          <a className="rc-git" href={GITHUB_URL} target="_blank" rel="noopener noreferrer" aria-label="GitHub"><Github size={20} /></a>
          <Link href="/start" className="rc-nav-start">{zh ? "开始使用" : "Get started"} <ArrowUpRight size={16} /></Link>
          <button ref={toggle} className="rc-menu-button" type="button" aria-label={zh ? "导航菜单" : "Navigation menu"}
            aria-controls="rc-mobile" aria-expanded={mobile} onClick={() => setMobile(v => !v)}>
            {mobile ? <X /> : <Menu />}
          </button>
        </div>
        <div id="rc-mobile" hidden={!mobile} ref={menu} onKeyDown={containFocus}>
          {link(["/start", "Get started", "开始使用"])}
          {primary.map(link)}
          <hr />
          {platform.map(link)}
          <a href={GITHUB_URL}>GitHub <ArrowUpRight size={17}/></a>
          <button type="button" onClick={() => {setMobile(false); toggle.current?.focus();}}>{zh ? "关闭" : "Close"} <X size={18} /></button>
        </div>
      </nav>
    </header>
  );
}

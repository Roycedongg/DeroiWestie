"use client";

import { useEffect, useRef, useState } from "react";
import { Download, X } from "lucide-react";

type InstallEvent = Event & {
  prompt: () => Promise<{ outcome: "accepted" | "dismissed" }>;
};

export default function InstallStaffApp() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null);
  const [insecure, setInsecure] = useState(false);
  const [installed, setInstalled] = useState(false);
  const help = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const offer = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallEvent);
    };
    const finish = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", finish);
    return () => {
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", finish);
    };
  }, []);

  async function install() {
    setInsecure(!window.isSecureContext);
    if (!prompt) return help.current?.showModal();
    setPrompt(null);
    try {
      const result = await prompt.prompt();
      if (result?.outcome === "accepted") setInstalled(true);
    } catch {
      help.current?.showModal();
    }
  }

  if (installed) return null;
  return (
    <>
      <button type="button" className="staff-inline staff-install" onClick={install}>
        <Download size={16} aria-hidden="true" />
        添加到桌面
      </button>
      <dialog className="staff-dialog" ref={help} aria-labelledby="install-title">
        <div className="staff-panel-heading">
          <h2 id="install-title">安装 DeRoi Staff</h2>
          <button
            type="button"
            className="staff-icon-button"
            onClick={() => help.current?.close()}
            aria-label="关闭"
          >
            <X size={18} />
          </button>
        </div>
        <div className="staff-form">
          {insecure && <p className="staff-alert">当前连接仅适合预览。请用 HTTPS 地址安装完整版。</p>}
          <p>
            <strong>iPhone</strong> · 用 Safari 打开工作台，轻点「共享」和「添加到主屏幕」，开启「作为网页
            App 打开」后添加。
          </p>
          <p>
            <strong>Android</strong> · 用 Chrome 打开工作台，从菜单选择「安装应用」或「添加到主屏幕」。
          </p>
          <p>
            <strong>电脑</strong> · 在 Chrome 或 Edge 地址栏中选择安装图标。
          </p>
        </div>
      </dialog>
    </>
  );
}

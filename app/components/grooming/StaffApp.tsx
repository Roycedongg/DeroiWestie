"use client";

import { useEffect, useState } from "react";

export default function StaffApp({ scope }: { scope: string }) {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);

    if (window.isSecureContext && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/staff-sw.js", { scope, updateViaCache: "none" })
        .catch((error) => console.warn("DeRoi Staff 离线提示不可用", error));
    }

    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, [scope]);

  if (!offline) return null;
  return (
    <div className="staff-offline" role="status">
      网络已断开。请保留此页面，恢复连接后再保存或上传。
    </div>
  );
}

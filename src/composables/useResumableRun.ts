import { run, sseFetchHeaders } from "@/api/agent";

/**
 * 可续订运行订阅：连接 /api/AgentRun/Stream（SSE），逐帧回调；
 * 断线自动重连，并凭「已收到的最大序号 lastSeq」从断点续传——不重不漏。
 *
 * 与传统同步流式（一个请求打到底、断了就丢）相比：
 * - 执行在后台，请求方断开不影响运行；
 * - 每帧带单调序号（SSE `id:`），重连时带 fromSeq 只取新帧；
 * - 收到运行终态帧（run_status）即结束订阅，不空转重连。
 */
export interface ResumableRunHandlers {
  /** 每一帧执行产出（DataFlowDTO 的 JSON 原文 + 该帧序号） */
  onFrame: (frameJson: string, seq: number) => void;
  /** 运行到达终态（completed/failed/canceled/interrupted） */
  onStatus?: (status: string) => void;
  /** 连接层错误（会自动重连，仅供观测） */
  onError?: (err: unknown) => void;
}

export interface ResumableRunHandle {
  start: (runId: string, handlers: ResumableRunHandlers, fromSeq?: number) => Promise<void>;
  stop: () => void;
  readonly lastSeq: number;
}

export function useResumableRun(): ResumableRunHandle {
  let controller: AbortController | null = null;
  let stopped = false;
  let lastSeq = 0;

  async function connectOnce(runId: string, handlers: ResumableRunHandlers): Promise<void> {
    controller = new AbortController();
    const resp = await fetch(run.streamUrl(runId, lastSeq), {
      method: "GET",
      headers: sseFetchHeaders(),
      signal: controller.signal,
    });
    if (!resp.ok || !resp.body) throw new Error(`stream http ${resp.status}`);

    const reader = resp.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buf = "";
    let curId = -1;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";

      for (const raw of lines) {
        const line = raw.replace(/\r$/, "");
        if (line.startsWith("id:")) {
          curId = Number(line.slice(3).trim());
          continue;
        }
        if (!line.startsWith("data:")) continue;

        const data = line.slice(5).trim();
        // 去重：已渲染过的序号跳过（重放与直播重叠时天然幂等）
        if (curId >= 0 && curId <= lastSeq) {
          curId = -1;
          continue;
        }
        if (curId >= 0) lastSeq = curId;

        handlers.onFrame(data, curId);

        try {
          const f = JSON.parse(data);
          const t = f?.Type ?? f?.type;
          if (t === "run_status") {
            stopped = true;
            handlers.onStatus?.(String(f?.Content ?? f?.content ?? ""));
          }
        } catch {
          /* 非 JSON 帧忽略解析 */
        }
        curId = -1;
        if (stopped) break;
      }
      if (stopped) break;
    }
  }

  async function start(runId: string, handlers: ResumableRunHandlers, fromSeq = 0): Promise<void> {
    stopped = false;
    lastSeq = fromSeq;
    let backoff = 1000;

    while (!stopped) {
      try {
        await connectOnce(runId, handlers);
        if (stopped) break;
        // 流正常结束但未见终态：查一次状态，终态则收尾，否则重连续传
        try {
          const res: any = await run.status(runId);
          const st = String(res?.data?.status ?? res?.data?.Status ?? "").toLowerCase();
          if (["completed", "failed", "canceled", "interrupted"].includes(st)) {
            handlers.onStatus?.(st);
            break;
          }
          // 兼容 Pascal / 大小写混用
          const st2 = String(res?.Data?.Status ?? res?.Data?.status ?? "").toLowerCase();
          if (["completed", "failed", "canceled", "interrupted"].includes(st2)) {
            handlers.onStatus?.(st2);
            break;
          }
        } catch {
          /* 状态查询失败则继续重连 */
        }
        backoff = 1000;
      } catch (err) {
        if (controller?.signal.aborted || stopped) break;
        handlers.onError?.(err);
        backoff = Math.min(backoff * 2, 15000);
      }
      if (stopped) break;
      await new Promise((r) => setTimeout(r, backoff));
    }
  }

  function stop() {
    stopped = true;
    try {
      controller?.abort();
    } catch {
      /* ignore */
    }
  }

  return {
    start,
    stop,
    get lastSeq() {
      return lastSeq;
    },
  };
}

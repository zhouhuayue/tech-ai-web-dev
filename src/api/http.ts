import axios, { type AxiosError } from "axios";
import { formatHttpErrorMessage } from "@/utils/textEncoding";

/** 与后端 ResponseModel 一致：{ code, msg, data } */
export interface ApiResponse<T = unknown> {
  code: number;
  msg?: string;
  data?: T;
}

const service = axios.create({
  headers: {
    "Content-Type": "application/json;charset=UTF-8",
    Accept: "application/json;charset=UTF-8",
  },
  responseType: "json",
});

service.interceptors.request.use(
  (config) => {
    // FormData 须由浏览器设置 multipart boundary；保留全局 application/json 会导致上传 400
    if (typeof FormData !== "undefined" && config.data instanceof FormData) {
      const headers = config.headers as Record<string, unknown>;
      delete headers["Content-Type"];
      delete headers["content-type"];
    }
    return config;
  },
  (error) => Promise.reject(error)
);

service.interceptors.response.use(
  (response) => response.data,
  (error: AxiosError) => {
    const message = formatHttpErrorMessage(error);
    console.error("请求出错：", message);
    return Promise.reject(new Error(message));
  }
);

export default service;

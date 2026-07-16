# 基座来自 Docker Hub（library/nginx）。国内服务器若 pull 超时，请先配置
# daemon.json registry-mirrors，或：
#   docker pull <镜像加速前缀>/library/nginx:1.18.0
#   docker tag  <镜像加速前缀>/library/nginx:1.18.0 nginx:1.18.0
# 再执行 docker compose build（勿在未确认可用性时写死私有仓库地址）。
FROM nginx:1.18.0

LABEL authors="tech"

RUN mkdir -p /etc/nginx/conf

COPY nginx.conf /etc/nginx/nginx.conf
COPY tech-all.conf /etc/nginx/tech-all.conf
COPY proxy-knowledge.conf /etc/nginx/proxy-knowledge.conf
COPY resources/ /etc/nginx/html/ai

EXPOSE 6659
#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if [ ! -d ".venv" ]; then
  python3 -m venv .venv
fi

.venv/bin/pip install --upgrade pip
.venv/bin/pip install -r requirements.txt

mkdir -p data logs

if [ ! -f ".env" ]; then
  cp .env.example .env
  chmod 600 .env
  echo "Arquivo .env criado a partir de .env.example."
  echo "Edite o .env para informar ADMIN_KEY (>= 24 chars em produção) e GITHUB_TOKEN."
fi

echo ""
echo "Setup concluído! Recomendações para iniciar com segurança na porta 3050:"
echo "  • Usuário dedicado (systemd):"
echo "      sudo useradd --system --home /srv/tpt-tasks-api --shell /usr/sbin/nologin tpt || true"
echo "      sudo mkdir -p /srv/tpt-tasks-api && sudo rsync -a --delete ./ /srv/tpt-tasks-api/"
echo "      sudo chown -R tpt:tpt /srv/tpt-tasks-api && sudo chmod 700 /srv/tpt-tasks-api /srv/tpt-tasks-api/data"
echo "      sudo cp tpt-tasks-api.service /etc/systemd/system/ && sudo systemctl daemon-reload && sudo systemctl enable --now tpt-tasks-api"
echo "  • Com PM2 (usuário não-root): pm2 start ecosystem.config.cjs && pm2 save"
echo "  • Teste local: curl http://127.0.0.1:3050/api/health"

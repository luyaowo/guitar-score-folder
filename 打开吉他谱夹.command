#!/bin/zsh

set -e

project_dir=${0:A:h}
cd "$project_dir"

if [[ ! -d node_modules ]]; then
  echo "第一次打开，正在准备运行环境……"
  npm install
fi

echo "吉他谱夹即将打开。使用期间请保持这个窗口开启。"
npm run dev -- --open

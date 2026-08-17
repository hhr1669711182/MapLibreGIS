# MapLibre GIS Vue3 重构版

将原 `index.html` 单文件版本迁移到 **Vue 3 + TypeScript + Vite**，并新增 **WebSocket 实时点位** 与 **setData / deck.gl 渲染策略对比**。

## 功能

- Vue 3 SFC（Composition API + `<script setup lang="ts">`）+ 严格 TypeScript
- MapLibre GL JS 3.6（开源底图：街道/卫星/地形/深色/浅色/Positron）
- 2D/3D 模式切换、Navigation/Fullscreen/Scale 控件
- 实时数据可视化：
  - `mock` 模拟器：随机游走点位，默认 1 Hz 推送
  - `websocket` 真实数据源：支持 `features` 全量 + `update` 增量、自动指数退避重连
  - 通过 `setData(FeatureCollection)` 喂给 GeoJSON Source 渲染
- 渲染策略自动切换：
  - < 5000 点：MapLibre `setData` 路径
  - ≥ 5000 点：自动改用 `deck.gl` `ScatterplotLayer`（基于 `@deck.gl/mapbox` 注入 MapLibre）
  - 顶部面板可手动强制 / 关闭切换
- Pinia 状态、可在面板查看 FPS / KB·s⁻¹ / 当前点数 / 渲染策略

## 启动

```bash
cd vue-app
pnpm install
pnpm dev          # http://localhost:5173
pnpm typecheck    # 严格类型检查
pnpm build        # 生产构建
```

## 接入真实 WebSocket

将右侧“实时数据”面板的 *数据源* 切到 `WebSocket`，填入 `ws://host:port/path`，约定服务端推送：

```json
{ "type": "features", "features": [ { "type": "Feature", "geometry": { "type": "Point", "coordinates": [116.4, 39.9] }, "properties": { "id": "p-001", "name": "车辆-001", "status": "online", "value": 73.5, "speed": 12.3, "updatedAt": 1730000000000 } } ] }
```

或单点增量：

```json
{ "type": "update", "feature": { ... } }
```

连接建立后客户端会发送 `{ "type": "subscribe", "topic": "realtime.points" }`，可在 `WsRealtimeSource` 中修改。

## 目录结构

```
vue-app/
├─ index.html
├─ vite.config.ts
├─ tsconfig.json / tsconfig.node.json
├─ src/
│  ├─ main.ts
│  ├─ App.vue
│  ├─ styles/main.css
│  ├─ types/gis.ts
│  ├─ config/baseLayers.ts
│  ├─ composables/useMap.ts
│  ├─ composables/useRealtime.ts
│  ├─ services/
│  │  ├─ realtimeSource.ts   (抽象)
│  │  ├─ mockSource.ts       (本地模拟)
│  │  ├─ wsSource.ts         (真实 WebSocket + 重连)
│  │  ├─ deckOverlay.ts      (deck.gl 注入 MapLibre)
│  │  └─ mapLayers.ts        (实时点位 Source/Layer 注入)
│  ├─ components/
│  │  ├─ TopBar.vue
│  │  ├─ ToolPanel.vue
│  │  ├─ BaseLayerPanel.vue
│  │  ├─ RealtimePanel.vue
│  │  └─ MapStatus.vue
│  └─ utils/{geojson,throttle}.ts
```

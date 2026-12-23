import React from 'react';
import ReactDOM from 'react-dom/client';
import './legacy/app.css';
import { ErrorBoundary, App, ddbBootLoad } from './legacy/app.js';

// v637: 앱 데이터는 큰 보관함(IndexedDB)에 — 화면을 그리기 전에 먼저 읽어 둠(최대 4초)
const start = () => ReactDOM.createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
Promise.resolve().then(() => ddbBootLoad()).catch(() => {}).then(start);

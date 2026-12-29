import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as THREE from 'three';
import { fellaAPI } from '../lib/api';
import type { PerfMode } from '../lib/types';

interface VisualizerProps {
  perfMode: PerfMode;
  onPerfModeChange: (mode: PerfMode) => void;
}

const BAR_COUNT_BY_MODE: Record<PerfMode, number> = {
  Ultra: 128,
  Balanced: 64,
  Performance: 32,
  'Reduced Motion': 16,
};

export default function Visualizer({ perfMode, onPerfModeChange }: VisualizerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglAvailable, setWebglAvailable] = useState(true);
  const [analyserData, setAnalyserData] = useState<{ frequency: number[]; timeDomain: number[]; timestamp: number }>({
    frequency: [], timeDomain: [], timestamp: 0,
  });

  // Poll analyser data from the audio window
  useEffect(() => {
    let cancelled = false;
    const loop = async () => {
      if (cancelled) return;
      try {
        const data = await fellaAPI.analyserGet();
        if (!cancelled) setAnalyserData(data);
      } catch (e) {
        // analyser not available yet — ignore
      }
      setTimeout(loop, 50);
    };
    loop();
    return () => { cancelled = true; };
  }, []);

  const barCount = useCallback(() => BAR_COUNT_BY_MODE[perfMode], [perfMode]);

  // ---- Three.js WebGL visualizer ----
  useEffect(() => {
    if (!webglAvailable) return;
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    const bars: THREE.Mesh[] = [];
    let rafId = 0;

    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      container.appendChild(renderer.domElement);

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 0.1, 100);
      camera.position.z = 6;

      const count = barCount();
      const geometry = new THREE.BoxGeometry(0.25, 0.25, 0.25);
      const spacing = 0.45;

      for (let i = 0; i < count; i++) {
        const material = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
        const bar = new THREE.Mesh(geometry, material);
        bar.position.x = (i - count / 2) * spacing;
        bar.position.y = -2;
        bar.scale.y = 0.5;
        scene.add(bar);
        bars.push(bar);
      }

      const ambientLight = new THREE.AmbientLight(0x404040, 1);
      scene.add(ambientLight);

      function animate() {
        rafId = requestAnimationFrame(animate);
        const freq = analyserData.frequency;
        const n = bars.length;
        if (freq.length > 0) {
          bars.forEach((bar, i) => {
            const idx = Math.min(Math.floor((i / Math.max(n - 1, 1)) * (freq.length - 1)), freq.length - 1);
            const h = (freq[idx] || 0) / 255;
            const scaleY = perfMode === 'Reduced Motion' ? 0.5 + h * 1.5 : 0.5 + h * 5;
            bar.scale.y = scaleY;
            bar.position.y = -2 + (scaleY - 1) / 2;
            bar.material.color.setHSL(0.55 + h * 0.25, 0.9, 0.45 + h * 0.3);
          });
          // Slow rotation for Ultra/Balanced
          if (perfMode !== 'Performance' && perfMode !== 'Reduced Motion') {
            scene.rotation.y += 0.005;
          }
        }
        renderer!.render(scene!, camera!);
      }
      animate();

      const onResize = () => {
        if (!camera || !renderer) return;
        camera.aspect = container.clientWidth / container.clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(container.clientWidth, container.clientHeight);
      };
      window.addEventListener('resize', onResize);

      return () => {
        window.removeEventListener('resize', onResize);
        cancelAnimationFrame(rafId);
        bars.forEach((b) => {
          b.geometry.dispose();
          (b.material as THREE.Material).dispose();
        });
        if (scene) scene.clear();
        if (renderer) {
          renderer.dispose();
          if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
        }
        renderer = null; scene = null; camera = null;
      };
    } catch (e) {
      setWebglAvailable(false);
    }
  }, [webglAvailable]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- 2D canvas fallback ----
  useEffect(() => {
    if (webglAvailable) return;
    const container = containerRef.current;
    if (!container) return;
    const canvas = document.createElement('canvas');
    container.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    function draw() {
      rafId = requestAnimationFrame(draw);
      const freq = analyserData.frequency;
      const n = barCount();
      const w = canvas.width;
      const h = canvas.height;
      const barW = Math.max(2, w / n);
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < n; i++) {
        const idx = Math.min(Math.floor((i / Math.max(n - 1, 1)) * Math.max(freq.length - 1, 0)), Math.max(freq.length - 1, 0));
        const height = (freq[idx] || 0) / 255;
        const barH = perfMode === 'Reduced Motion' ? height * h * 0.6 : height * h;
        ctx.fillStyle = `hsl(${180 + height * 60}, 100%, 50%)`;
        ctx.fillRect(i * barW + 1, h - barH, barW - 2, barH);
      }
    }
    draw();

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(rafId);
      if (container) container.innerHTML = '';
    };
  }, [webglAvailable, perfMode]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        background: '#0b0c10',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    />
  );
}
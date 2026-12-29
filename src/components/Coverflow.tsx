import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { fellaAPI } from '../lib/api';
import type { PerfMode } from '../lib/types';

interface CoverflowProps {
  perfMode: PerfMode;
}

export default function Coverflow({ perfMode }: CoverflowProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglAvailable, setWebglAvailable] = useState(true);
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Generate placeholder cover colors (no real artwork available yet)
  const coverColors = [
    0x3b82f6, 0xef4444, 0x10b981, 0xf59e0b, 0x8b5cf6,
    0xec4899, 0x06b6d4, 0x84cc16, 0xf97316, 0x6366f1,
  ];

  useEffect(() => {
    if (!webglAvailable) return;
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    const covers: THREE.Mesh[] = [];
    let rafId = 0;

    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      container.appendChild(renderer.domElement);

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0b0c10);
      camera = new THREE.PerspectiveCamera(60, container.clientWidth / container.clientHeight, 0.1, 100);
      camera.position.set(0, 2, 8);

      const light = new THREE.PointLight(0xffffff, 1);
      light.position.set(5, 5, 5);
      scene.add(light);
      scene.add(new THREE.AmbientLight(0x404040, 0.6));

      const count = perfMode === 'Ultra' || perfMode === 'Balanced' ? 10 : 6;
      const radius = 6;

      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const geometry = new THREE.PlaneGeometry(1.6, 1.6);
        const material = new THREE.MeshStandardMaterial({ color: coverColors[i % coverColors.length] });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(Math.sin(angle) * radius, 0, Math.cos(angle) * radius);
        mesh.lookAt(0, 0, 0);
        mesh.rotation.y += Math.PI;
        scene.add(mesh);
        covers.push(mesh);
      }

      function animate() {
        rafId = requestAnimationFrame(animate);
        const time = Date.now() * 0.001;
        covers.forEach((mesh, i) => {
          const baseAngle = (i / count) * Math.PI * 2;
          const offsetAngle = baseAngle + time * 0.3;
          mesh.position.set(Math.sin(offsetAngle) * radius, Math.sin(time + i) * 0.3, Math.cos(offsetAngle) * radius);
          mesh.lookAt(0, 0, 0);
          mesh.rotation.y += Math.PI;
          mesh.rotation.z = Math.sin(time + i) * 0.1;
          mesh.material.emissive.setHex(coverColors[i % coverColors.length]);
          mesh.material.emissiveIntensity = i === selectedIndex ? 0.3 : 0;
        });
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
        covers.forEach((c) => { c.geometry.dispose(); (c.material as THREE.Material).dispose(); });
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

  // ---- 2D fallback: simple grid of colored squares ----
  useEffect(() => {
    if (webglAvailable) return;
    const container = containerRef.current;
    if (!container) return;

    const grid = document.createElement('div');
    grid.style.display = 'grid';
    grid.style.gridTemplateColumns = 'repeat(auto-fill, minmax(80px, 1fr))';
    grid.style.gap = '12px';
    grid.style.padding = '24px';
    grid.style.width = '100%';
    grid.style.height = '100%';
    grid.style.boxSizing = 'border-box';
    grid.style.background = '#0b0c10';
    container.appendChild(grid);

    const count = perfMode === 'Ultra' || perfMode === 'Balanced' ? 10 : 6;
    const items: HTMLDivElement[] = [];
    for (let i = 0; i < count; i++) {
      const item = document.createElement('div');
      item.style.background = `hsl(${(i * 36) % 360}, 70%, 50%)`;
      item.style.aspectRatio = '1';
      item.style.borderRadius = '8px';
      item.style.transition = 'transform 0.2s';
      item.onclick = () => setSelectedIndex(i);
      items.push(item);
      grid.appendChild(item);
    }

    const animate = () => {
      const time = Date.now() * 0.001;
      items.forEach((item, i) => {
        const scale = 1 + Math.sin(time + i) * 0.05;
        item.style.transform = `scale(${scale})`;
        item.style.opacity = i === selectedIndex ? '1' : '0.7';
      });
      requestAnimationFrame(animate);
    };
    animate();

    return () => {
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
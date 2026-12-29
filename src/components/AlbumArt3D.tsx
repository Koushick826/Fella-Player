import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import type { PerfMode } from '../lib/types';

interface AlbumArt3DProps {
  trackId: string | null;
  perfMode: PerfMode;
}

export default function AlbumArt3D({ trackId, perfMode }: AlbumArt3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglAvailable, setWebglAvailable] = useState(true);

  // Placeholder color derived from trackId (no real artwork pipeline yet)
  const coverColor = trackId
    ? 0x000000 | (parseInt(trackId.slice(0, 6), 16) || 0x3b82f6)
    : 0x3b82f6;

  useEffect(() => {
    if (!webglAvailable) return;
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let cube: THREE.Mesh | null = null;
    let rafId = 0;

    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      container.appendChild(renderer.domElement);

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x0b0c10);
      camera = new THREE.PerspectiveCamera(60, container.clientWidth / container.clientHeight, 0.1, 100);
      camera.position.z = 4;

      const light = new THREE.PointLight(0xffffff, 1);
      light.position.set(3, 3, 5);
      scene.add(light);
      scene.add(new THREE.AmbientLight(0x404040, 0.5));

      const geometry = new THREE.BoxGeometry(1.6, 1.6, 0.2);
      const material = new THREE.MeshStandardMaterial({ color: coverColor, roughness: 0.3, metalness: 0.2 });
      cube = new THREE.Mesh(geometry, material);
      scene.add(cube);

      const wire = new THREE.WireframeGeometry(geometry);
      const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3 });
      const line = new THREE.LineSegments(wire, lineMat);
      scene.add(line);

      function animate() {
        rafId = requestAnimationFrame(animate);
        const time = Date.now() * 0.001;
        const speed = perfMode === 'Ultra' ? 0.8 : perfMode === 'Balanced' ? 0.5 : perfMode === 'Performance' ? 0.2 : 0;
        if (cube) {
          cube.rotation.x = time * speed;
          cube.rotation.y = time * speed;
        }
        if (line) {
          line.rotation.x = cube ? cube.rotation.x : 0;
          line.rotation.y = cube ? cube.rotation.y : 0;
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
        geometry.dispose();
        material.dispose();
        lineMat.dispose();
        if (scene) scene.clear();
        if (renderer) {
          renderer.dispose();
          if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
        }
        renderer = null; scene = null; camera = null; cube = null;
      };
    } catch (e) {
      setWebglAvailable(false);
    }
  }, [webglAvailable]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- 2D fallback: colored square ----
  useEffect(() => {
    if (webglAvailable) return;
    const container = containerRef.current;
    if (!container) return;

    const box = document.createElement('div');
    box.style.width = '200px';
    box.style.height = '200px';
    box.style.background = `hsl(${((trackId ? parseInt(trackId.slice(0, 6), 16) : 0x3b82f6) % 360)}, 70%, 50%)`;
    box.style.borderRadius = '16px';
    box.style.display = 'flex';
    box.style.alignItems = 'center';
    box.style.justifyContent = 'center';
    box.style.color = '#fff';
    box.style.fontSize = '24px';
    box.style.fontWeight = '600';
    box.style.margin = 'auto';
    box.textContent = trackId ? '♪' : '—';
    container.appendChild(box);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const time = Date.now() * 0.001;
      box.style.transform = `rotate(${Math.sin(time * 0.5) * 5}deg)`;
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      if (container) container.innerHTML = '';
    };
  }, [webglAvailable, trackId]); // eslint-disable-line react-hooks/exhaustive-deps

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
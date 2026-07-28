// components/Splash3D.js
//
// A short 3D intro animation shown once on app launch. Uses expo-gl to
// get a WebGL-like context on the device, then drives a plain three.js
// scene inside it — same rendering engine as a Three.js web app, just
// pointed at a native GL context instead of a browser canvas.
//
// This renders a rotating gold wireframe icosahedron with a slow pulsing
// glow-ring behind it — an abstract "energy/motion" mark rather than
// literally drawing your logo in 3D, since a flat logo.png doesn't have
// depth data to extrude. If you want your actual logo to appear, drop it
// in as a flat plane that fades in after the wireframe animation (see the
// comment near the bottom of animate() for where to add that).

import React, { useRef } from 'react';
import { View, StyleSheet, Animated } from 'react-native';
import { GLView } from 'expo-gl';
import * as THREE from 'three';
import { colors } from '../theme';

const ANIMATION_DURATION_MS = 2600;

export default function Splash3D({ onFinish }) {
  const fadeOut = useRef(new Animated.Value(1)).current;
  const hasFinished = useRef(false);

  function finish() {
    if (hasFinished.current) return;
    hasFinished.current = true;

    Animated.timing(fadeOut, {
      toValue: 0,
      duration: 400,
      useNativeDriver: true,
    }).start(() => onFinish());
  }

  function onContextCreate(gl) {
    const { drawingBufferWidth: width, drawingBufferHeight: height } = gl;

    const renderer = new THREE.WebGLRenderer({
      // expo-gl gives us a context object shaped like a canvas context;
      // three.js just needs .canvas to exist with the right dimensions.
      canvas: { width, height, style: {}, addEventListener() {}, removeEventListener() {} },
      context: gl,
    });
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0); // transparent, shows the black screen behind it

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
    camera.position.z = 4;

    // Wireframe icosahedron — reads as an abstract "network/motion" mark,
    // matches the geometric feel of the app's overall design.
    const geometry = new THREE.IcosahedronGeometry(1.3, 0);
    const material = new THREE.MeshBasicMaterial({
      color: 0xfdbf2d, // brand gold
      wireframe: true,
    });
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    // A second, larger, dimmer icosahedron rotating the opposite way for
    // a bit of depth/parallax rather than one flat spinning shape.
    const outerGeometry = new THREE.IcosahedronGeometry(1.9, 0);
    const outerMaterial = new THREE.MeshBasicMaterial({
      color: 0xb8871f, // dimmer gold
      wireframe: true,
      transparent: true,
      opacity: 0.35,
    });
    const outerMesh = new THREE.Mesh(outerGeometry, outerMaterial);
    scene.add(outerMesh);

    const startTime = Date.now();

    function animate() {
      const elapsed = Date.now() - startTime;

      mesh.rotation.x += 0.015;
      mesh.rotation.y += 0.02;
      outerMesh.rotation.x -= 0.008;
      outerMesh.rotation.y -= 0.011;

      // Gentle scale pulse so it doesn't feel static even at a glance.
      const pulse = 1 + Math.sin(elapsed / 400) * 0.03;
      mesh.scale.set(pulse, pulse, pulse);

      renderer.render(scene, camera);
      gl.endFrameEXP();

      if (elapsed < ANIMATION_DURATION_MS) {
        requestAnimationFrame(animate);
      } else {
        finish();
      }

      // To fade in your actual flat logo.png partway through instead of
      // (or in addition to) the wireframe shape: create a THREE.Sprite
      // with a THREE.TextureLoader().load(require('../public/logo.png'))
      // texture, add it to the scene around elapsed > 1200, and animate
      // its material.opacity from 0 to 1.
    }

    animate();
  }

  return (
    <Animated.View style={[styles.container, { opacity: fadeOut }]}>
      <GLView style={styles.glView} onContextCreate={onContextCreate} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  glView: {
    width: 260,
    height: 260,
  },
});

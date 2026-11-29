import React, { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js'

const palette = ['#3478ee', '#10adad', '#6a60d5', '#f6ad44', '#49b78e', '#f47869', '#71a2fb']

export default function Viewer({ truck, placed }) {
  const host = useRef(null)
  const sceneState = useRef(null)
  const [step, setStep] = useState(placed.length)
  const [labels, setLabels] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const el = host.current
    const [length, width, height] = [truck.length_m, truck.width_m, truck.height_m].map(Number)
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true })
    } catch {
      setError('The 3D viewer requires WebGL. The placement table includes the same coordinates.')
      return
    }
    const hud = new CSS2DRenderer()
    hud.domElement.className = 'scene-labels'
    el.append(renderer.domElement, hud.domElement)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setClearColor('#eaf2ff')
    const scene = new THREE.Scene()
    const scale = Math.max(length, width, height)
    const camera = new THREE.PerspectiveCamera(38, 1, scale / 200, scale * 200)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(length / 2, height / 2, width / 2)
    controls.minDistance = scale * .33
    controls.maxDistance = scale * 8
    const views = {
      Reset: [scale * .77, scale * .72, scale * 1.02],
      Top: [0, scale * 1.65, .001],
      Side: [0, 0, scale * 1.65],
      Front: [scale * 1.65, 0, 0],
    }
    const view = name => {
      camera.position.copy(controls.target).add(new THREE.Vector3(...views[name]))
      controls.update()
    }
    view('Reset')
    scene.add(new THREE.HemisphereLight('#ffffff', '#6e85a9', 2.1))
    const light = new THREE.DirectionalLight('#ffffff', 2.2)
    light.position.set(4, 8, 3)
    scene.add(light)
    const container = new THREE.BoxGeometry(length, height, width)
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(container), new THREE.LineBasicMaterial({ color: '#284974' }))
    frame.position.copy(controls.target)
    scene.add(frame)
    container.dispose()
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(length, width), new THREE.MeshStandardMaterial({ color: '#c7d8ef' }))
    floor.rotation.x = -Math.PI / 2
    floor.position.set(length / 2, -.002, width / 2)
    scene.add(floor)
    const boxes = placed.map((item, index) => {
      const [x, y, z] = item.origin
      const [l, w, h] = item.size
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(l, h, w), new THREE.MeshStandardMaterial({ color: palette[index % palette.length] }))
      mesh.position.set(x + l / 2, z + h / 2, y + w / 2)
      const outline = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color: '#183153', transparent: true, opacity: .45 }))
      mesh.add(outline)
      const tag = document.createElement('span')
      tag.className = 'box-label'
      tag.textContent = item.id
      const label = new CSS2DObject(tag)
      label.position.y = h / 2 + scale / 90
      label.visible = false
      mesh.add(label)
      scene.add(mesh)
      return { mesh, label }
    })
    const draw = () => {
      renderer.render(scene, camera)
      hud.render(scene, camera)
    }
    const resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = el
      if (!w || !h) return
      camera.aspect = w / h
      camera.zoom = Math.min(1, camera.aspect / 1.28)
      camera.updateProjectionMatrix()
      renderer.setSize(w, h)
      hud.setSize(w, h)
      draw()
    })
    resize.observe(el)
    controls.addEventListener('change', draw)
    sceneState.current = { boxes, view, draw }
    return () => {
      sceneState.current = null
      resize.disconnect()
      controls.dispose()
      scene.traverse(node => {
        node.geometry?.dispose()
        node.material?.dispose()
      })
      renderer.dispose()
      renderer.forceContextLoss()
      el.replaceChildren()
    }
  }, [truck, placed])

  useEffect(() => {
    const scene = sceneState.current
    if (!scene) return
    scene.boxes.forEach(({ mesh, label }, i) => {
      mesh.visible = i < step
      label.visible = labels && i < step
    })
    scene.draw()
  }, [step, labels])

  return <div className="paper viewer">
    <div className="section-head"><div><h2>3D load plan</h2><p>Drag to orbit and scroll to zoom.</p></div>
      <div className="actions">{['Reset', 'Top', 'Side', 'Front'].map(view =>
        <button key={view} onClick={() => { sceneState.current?.view(view); sceneState.current?.draw() }} disabled={!!error}>{view}</button>)}</div>
    </div>
    <div className="scene" ref={host}>{error && <p role="alert">{error}</p>}</div>
    <div className="stepbar">
      <label><input type="checkbox" checked={labels} onChange={e => setLabels(e.target.checked)} disabled={!!error} /> Package labels</label>
      <button aria-label="Previous package" disabled={step === 0 || !!error} onClick={() => setStep(n => n - 1)}>−</button>
      <input aria-label="Loading step" type="range" min="0" max={placed.length} value={step} disabled={!!error} onChange={e => setStep(Number(e.target.value))} />
      <button aria-label="Next package" disabled={step === placed.length || !!error} onClick={() => setStep(n => n + 1)}>+</button>
      <output>{step} / {placed.length} loaded</output>
    </div>
    {step > 0 && <div className="current-box"><strong>{placed[step - 1].id} · {placed[step - 1].name}</strong> <span>{placed[step - 1].size.join(' × ')} m in its loaded orientation</span></div>}
  </div>
}

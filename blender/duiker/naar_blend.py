"""Zet de uitvoer terug in een net .blend-bestand: model, ingepakte texturen, skelet en gewichten. Gebruik: python naar_blend.py <werkmap> <uit.blend>"""
import sys, os, bpy, numpy as np
W, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]); T = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'uit'); b = open(T + '/duiker.bin', 'rb').read(); n, m = np.frombuffer(b, np.uint32, 2); o = 16
def take(t, k): global o; a = np.frombuffer(b, t, k, o); o += a.nbytes; return a
P = take(np.int16, n * 3).reshape(-1, 3) / 32767 * 2; U = take(np.uint16, n * 2).reshape(-1, 2) / 65535; I = take(np.uint16, m).reshape(-1, 3); N = take(np.int8, n * 3).reshape(-1, 3) / 127; take(np.uint8, n); K = take(np.uint8, n * 4).reshape(-1, 4); Q = take(np.uint8, n * 4).reshape(-1, 4) / 255
bpy.ops.wm.open_mainfile(filepath=W + '/duiker.blend'); ao = bpy.data.objects['skelet']; BN = ['hips', 'spine', 'chest', 'head', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'footL', 'finL', 'tipL', 'thighR', 'shinR', 'footR', 'finR', 'tipR', 'handL', 'handR']
for x in list(bpy.data.objects):
    if x is not ao: bpy.data.objects.remove(x)
for i in list(bpy.data.images): bpy.data.images.remove(i)
for e in ao.data.bones: e.use_deform = True
me = bpy.data.meshes.new('duiker'); me.from_pydata(P.tolist(), [], I.tolist()); me.shade_smooth(); me.uv_layers.new(name='uv').data.foreach_set('uv', U[I.ravel()].astype(np.float32).ravel()); me.normals_split_custom_set_from_vertices([tuple(v / np.linalg.norm(v)) if v.any() else (0, 0, 1) for v in N]); ob = bpy.data.objects.new('duiker', me); bpy.context.scene.collection.objects.link(ob)
for i, b_ in enumerate(BN):
    g = ob.vertex_groups.new(name=b_)
    for v, s in zip(*np.where((K == i) & (Q > 0))): g.add([int(v)], float(Q[v, s]), 'ADD')
a = ob.modifiers.new('skelet', 'ARMATURE'); a.object = ao; ob.parent = ao
mt = bpy.data.materials.new('duiker'); mt.use_nodes = True; t = mt.node_tree; bs = t.nodes['Principled BSDF']
def tex(f, cs): i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(f'{T}/duiker-{f}.webp'); i.image.colorspace_settings.name = cs; i.image.pack(); return i
t.links.new(tex('kleur', 'sRGB').outputs[0], bs.inputs['Base Color']); nm = t.nodes.new('ShaderNodeNormalMap'); t.links.new(tex('normaal', 'Non-Color').outputs[0], nm.inputs['Color']); t.links.new(nm.outputs[0], bs.inputs['Normal']); sp = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(tex('stof', 'Non-Color').outputs[0], sp.inputs[0]); r = t.nodes.new('ShaderNodeMath'); r.operation = 'SUBTRACT'; r.inputs[0].default_value = 1.02; t.links.new(sp.outputs[0], r.inputs[1]); t.links.new(r.outputs[0], bs.inputs['Roughness']); me.materials.append(mt)
ao.pose.bones['armL'].rotation_mode = 'XYZ'; bpy.ops.outliner.orphans_purge(do_recursive=True); bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=True); print('blend', os.path.getsize(OUT) // 1024, 'kB')
# proef op de som: buig een arm en kijk of alleen die kant beweegt
ao.pose.bones['armL'].rotation_euler = (0.8, 0, 0); bpy.context.view_layer.update(); e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; q = np.array([v.co for v in e.vertices]); d = np.linalg.norm(q - P, axis=1); print('bewogen links', int((d[P[:, 0] > .2] > .01).sum()), 'benen', int((d[P[:, 2] < -.4] > .001).sum()))

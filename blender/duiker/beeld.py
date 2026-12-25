"""Proefrender in Blender van de lichte versie met de gebakken texturen. Gebruik: python beeld.py <werkmap> <texturen> <uitmap>"""
import sys, os, bpy, numpy as np
from mathutils import Vector
W, T, OUT = sys.argv[1:4]; bpy.ops.wm.open_mainfile(filepath=W + '/duiker.blend'); sc = bpy.context.scene; L = bpy.data.objects['lichaam']; L.hide_render = False
m = bpy.data.materials.new('duiker'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']
def tex(n, cs): i = t.nodes.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(os.path.abspath(f'{T}/duiker-{n}.webp')); i.image.colorspace_settings.name = cs; return i
t.links.new(tex('kleur', 'sRGB').outputs[0], b.inputs['Base Color']); nm = t.nodes.new('ShaderNodeNormalMap'); t.links.new(tex('normaal', 'Non-Color').outputs[0], nm.inputs['Color']); t.links.new(nm.outputs[0], b.inputs['Normal'])
sp = t.nodes.new('ShaderNodeSeparateColor'); t.links.new(tex('stof', 'Non-Color').outputs[0], sp.inputs[0]); r = t.nodes.new('ShaderNodeMath'); r.operation = 'SUBTRACT'; r.inputs[0].default_value = 1.02; t.links.new(sp.outputs[0], r.inputs[1]); t.links.new(r.outputs[0], b.inputs['Roughness'])
L.data.materials.clear(); L.data.materials.append(m); sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.view_settings.view_transform = 'AgX'; w = sc.world; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .5, .6, 1)
l = bpy.data.lights.new('l', 'SUN'); l.energy = 4; l.angle = .1; lo = bpy.data.objects.new('l', l); sc.collection.objects.link(lo); c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co
for n, d, cc, s, res in [('rug', (0, 1, 0), (0, 0, -.42), 2.75, (560, 1000)), ('voor', (0, -1, 0), (0, 0, -.42), 2.75, (560, 1000)), ('zij', (1, .1, 0), (0, 0, -.42), 2.75, (560, 1000)), ('schuin', (-.7, .9, -.5), (0, .05, .35), 1.0, (840, 840)), ('gezicht', (.35, -.8, .75), (0, .02, .68), .62, (840, 840))]:
    if len(sys.argv) > 4 and n not in sys.argv[4]: continue
    d = Vector(d).normalized(); co.location = Vector(cc) + d * 4; z = d; y = Vector((0, 0, 1)); y = (y - z * y.dot(z)).normalized(); x = y.cross(z); from_ = __import__('mathutils').Matrix((x, y, z)).transposed(); co.rotation_euler = from_.to_euler(); c.ortho_scale = s
    lo.rotation_euler = (-(d * .6 + y * .6 - x * .5)).to_track_quat('-Z', 'Y').to_euler(); sc.render.resolution_x, sc.render.resolution_y = res; sc.render.filepath = f'{OUT}/{n}.png'; bpy.ops.render.render(write_still=True)

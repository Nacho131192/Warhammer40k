"""blender --background --factory-startup --python arte/blender/esculpir.py -- <id,id…> [--ver salida.png] [--exportar]"""
import sys, os, time, bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import taller, lideres
try: import colosos
except ImportError: colosos = None
args = sys.argv[sys.argv.index('--') + 1:]; root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
done = []
for uid in args[0].split(','):
    t0 = time.time(); t = taller.Taller(uid); getattr(lideres, uid, None) and getattr(lideres, uid)(t) or (colosos and hasattr(colosos, uid) and getattr(colosos, uid)(t)); print(f'{uid}: esculpido en {time.time() - t0:.1f} s, {len(t.parts)} piezas, {t.total()} triángulos', flush=True)
    if '--exportar' in args: t.export(os.path.join(root, 'src', 'render3d', 'sculpts'))
    done.append(t)
if '--ver' in args: taller.render(done, args[args.index('--ver') + 1])

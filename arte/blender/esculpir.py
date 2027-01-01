"""blender --background --factory-startup --python arte/blender/esculpir.py -- <id,id…> [--ver salida.png] [--exportar]"""
import sys, os, time, bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode = True
import taller, lideres, colosos, tropas, refuerzos
args = sys.argv[sys.argv.index('--') + 1:]; root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
done = []
for uid in args[0].split(','):
    t0 = time.time(); t = taller.Taller(uid); own = tropas if hasattr(tropas, uid) else lideres if hasattr(lideres, uid) else colosos; getattr(own, uid)(t)
    if hasattr(refuerzos, uid): getattr(refuerzos, uid)(t)
    print(f'{uid}: esculpido en {time.time() - t0:.1f} s, {len(t.parts)} piezas, {t.total()} triángulos', flush=True)
    t.boca = refuerzos.BOCAS.get(uid)
    if '--ilimitada' in args: t.export(os.path.join(root, 'src', 'render3d', 'sculpts'), raw=refuerzos.PRESUPUESTO[uid]['targets'][0] * 3.4)
    if '--exportar' in args: t.export(os.path.join(root, 'src', 'render3d', 'sculpts'), **refuerzos.PRESUPUESTO.get(uid, {}))
    done.append(t)
if '--ver' in args: taller.render(done, args[args.index('--ver') + 1])

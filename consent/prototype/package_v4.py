"""Package the isolated editor test and offline practice form outside Git."""
from build import base,build,Path
from preview import preview
import sys,tempfile,zipfile

def package(target):
    if base.parent.parent in target.resolve().parents:
        raise ValueError('Choose an output outside Git')
    with tempfile.TemporaryDirectory() as tmp:
        folder=Path(tmp)/'editor'
        build(folder)
        practice=Path(tmp)/'Try-it.html'
        preview(folder,practice)
        with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED) as archive:
            for f in folder.iterdir():
                archive.write(f,'editor/'+f.name)
            for f in [practice,base/'synthetic-id.jpg',base/'README.md']:
                archive.write(f,f.name)
    with zipfile.ZipFile(target) as archive:
        assert archive.testzip() is None
if __name__=='__main__':package(Path(sys.argv[1]))

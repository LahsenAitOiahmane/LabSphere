"""Fixed, reviewed login-theme bundle and realm-only configuration."""
from pathlib import Path

NAME='labsphere'
SOURCE=Path(__file__).resolve().parents[1]/'compose/keycloak/themes'/NAME
FILES=('login/theme.properties','login/footer.ftl',
       'login/messages/messages_fr.properties','login/messages/messages_en.properties',
       'login/resources/css/labsphere-v4.css','login/resources/img/labsphere-mark.svg',
       'login/resources/img/labsphere-lab.jpg',
       'login/resources/fonts/OFL.txt',
       'login/resources/fonts/ibm-plex-sans-latin-400-normal.woff2',
       'login/resources/fonts/ibm-plex-sans-latin-500-normal.woff2',
       'login/resources/fonts/ibm-plex-sans-latin-600-normal.woff2')
FIELDS=('loginTheme','internationalizationEnabled','supportedLocales','defaultLocale')

def settings(realm):
    return {'loginTheme':NAME,'internationalizationEnabled':True,
            'supportedLocales':sorted(set(realm.get('supportedLocales',[]))|{'fr','en'}),
            'defaultLocale':'fr'}

def validate_bundle(source=SOURCE):
    if source.is_symlink() or not source.is_dir():
        raise ValueError('Require reviewed login theme directory')
    actual=set()
    for path in source.rglob('*'):
        if path.is_symlink():
            raise ValueError('Theme symlinks are refused')
        if path.is_file():
            actual.add(path.relative_to(source).as_posix())
    if actual!=set(FILES):
        raise ValueError('Unexpected login theme bundle files')
    return source

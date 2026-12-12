const en = {
  title: 'Settings',
  'language.title': 'Language',
  'language.name.en': 'English',
  'language.name.pt-BR': 'Português (Brasil)',
  'language.name.es': 'Español',
  'theme.title': 'Theme',
  'theme.system': 'System',
  'theme.light': 'Light',
  'theme.dark': 'Dark',
};

const ptBR: Record<keyof typeof en, string> = {
  title: 'Ajustes',
  'language.title': 'Idioma',
  'language.name.en': 'English',
  'language.name.pt-BR': 'Português (Brasil)',
  'language.name.es': 'Español',
  'theme.title': 'Tema',
  'theme.system': 'Sistema',
  'theme.light': 'Claro',
  'theme.dark': 'Escuro',
};

const es: Record<keyof typeof en, string> = {
  title: 'Ajustes',
  'language.title': 'Idioma',
  'language.name.en': 'English',
  'language.name.pt-BR': 'Português (Brasil)',
  'language.name.es': 'Español',
  'theme.title': 'Tema',
  'theme.system': 'Sistema',
  'theme.light': 'Claro',
  'theme.dark': 'Oscuro',
};

export const settings = { en, 'pt-BR': ptBR, es };

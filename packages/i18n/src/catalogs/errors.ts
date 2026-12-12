const en = {
  invalid_phone: 'Use the format with country code, for example +55 11 99999-0000.',
  invalid_username: 'Use 3 to 32 characters: lowercase letters, numbers, dot or dash.',
  username_taken: 'That name is already taken. Try another one.',
  phone_taken: 'This number already has an account. Signing you in.',
  bridge_unreachable: "Couldn't reach the server. Try again.",
  login_failed: 'The account was created, but signing in failed. Try again.',
  unknown: 'Something went wrong. Try again.',
};

const ptBR: Record<keyof typeof en, string> = {
  invalid_phone: 'Use o formato com DDI, por exemplo +55 11 99999-0000.',
  invalid_username: 'Use 3 a 32 caracteres: letras minúsculas, números, ponto ou traço.',
  username_taken: 'Esse nome já está em uso. Tente outro.',
  phone_taken: 'Este número já tem uma conta. Entrando nela.',
  bridge_unreachable: 'Não deu para falar com o servidor. Tente de novo.',
  login_failed: 'A conta foi criada, mas o login falhou. Tente de novo.',
  unknown: 'Algo deu errado. Tente de novo.',
};

const es: Record<keyof typeof en, string> = {
  invalid_phone: 'Usa el formato con código de país, por ejemplo +55 11 99999-0000.',
  invalid_username: 'Usa de 3 a 32 caracteres: letras minúsculas, números, punto o guion.',
  username_taken: 'Ese nombre ya está en uso. Prueba con otro.',
  phone_taken: 'Este número ya tiene una cuenta. Iniciando sesión.',
  bridge_unreachable: 'No se pudo conectar con el servidor. Inténtalo de nuevo.',
  login_failed: 'La cuenta se creó, pero el inicio de sesión falló. Inténtalo de nuevo.',
  unknown: 'Algo salió mal. Inténtalo de nuevo.',
};

export const errors = { en, 'pt-BR': ptBR, es };

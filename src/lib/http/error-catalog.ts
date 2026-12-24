export const ERROR_STATUS = {
  UNAUTHENTICATED: 401,
  NOT_ELIGIBLE: 403,
  FORBIDDEN: 403,
  INVALID_FILE_TYPE: 415,
  FILE_TOO_LARGE: 413,
  STORAGE_FULL: 409,
  UPLOAD_EXPIRED: 410,
  UPLOAD_IN_PROGRESS: 409,
  INVALID_STATE: 409,
  NOT_FOUND: 404,
  PROCESSING_FAILED: 500,
  RESTORE_FAILED: 500,
  DISCORD_UNAVAILABLE: 503,
  VALIDATION_ERROR: 400,
  INTERNAL_ERROR: 500,
} as const;

export type ErrorCode = keyof typeof ERROR_STATUS;

export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  UNAUTHENTICATED: 'Você precisa entrar para continuar.',
  NOT_ELIGIBLE: 'Sua conta não atende aos requisitos de acesso.',
  FORBIDDEN: 'Você não tem permissão para realizar esta ação.',
  INVALID_FILE_TYPE: 'Formato de arquivo não suportado. Envie JPEG, PNG, WebP, GIF ou AVIF.',
  FILE_TOO_LARGE: 'O arquivo ultrapassa o limite de 1 MB.',
  STORAGE_FULL: 'O armazenamento está cheio. Novos uploads estão pausados.',
  UPLOAD_EXPIRED: 'O prazo deste upload expirou. Selecione o arquivo novamente.',
  UPLOAD_IN_PROGRESS: 'O processamento deste upload já está em andamento.',
  INVALID_STATE: 'Esta ação não está disponível no estado atual da imagem.',
  NOT_FOUND: 'Registro não encontrado.',
  PROCESSING_FAILED: 'Não foi possível processar a imagem. Tente novamente.',
  RESTORE_FAILED: 'Não foi possível restaurar a imagem. Tente novamente.',
  DISCORD_UNAVAILABLE:
    'Não foi possível validar seus cargos no Discord agora. Tente novamente em instantes.',
  VALIDATION_ERROR: 'Dados inválidos na requisição.',
  INTERNAL_ERROR: 'Erro interno inesperado.',
};

export const ERROR_CODES = Object.keys(ERROR_STATUS) as ErrorCode[];

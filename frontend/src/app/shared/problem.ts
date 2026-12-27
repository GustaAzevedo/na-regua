import { HttpErrorResponse } from '@angular/common/http';

const MESSAGES: Record<string, string> = {
  SLOT_TAKEN: 'Alguém acabou de pegar esse horário. Escolha outro.',
  SHOP_CLOSED: 'A barbearia fecha nesse horário. Escolha outro.',
  TIME_IN_THE_PAST: 'Esse horário já passou. Escolha outro.',
  SERVICE_NOT_FOUND: 'Esse serviço não está mais disponível. Escolha outro.',
  SHOP_NOT_FOUND: 'Não encontramos essa barbearia. Confira o endereço.',
  APPOINTMENT_NOT_FOUND: 'Não encontramos esse horário. Confira se o link está completo.',
  APPOINTMENT_CLOSED: 'Esse horário já foi concluído ou cancelado.',
  ALREADY_STARTED: 'O horário já começou, então não dá mais para cancelar por aqui. Fale com a barbearia.',
  NOT_STARTED: 'Só dá para concluir depois que o horário começar.',
  INVALID_PHONE: 'Digite o celular com DDD, só com números.',
  INVALID_EMAIL: 'Confira o e-mail. Parece que falta alguma parte.',
  INVALID_CREDENTIALS: 'E-mail ou senha não conferem.',
  EMAIL_IN_USE: 'Esse e-mail já tem uma conta. Entre com ele.',
  WEAK_PASSWORD: 'Use uma senha com 10 caracteres ou mais.',
  PASSWORD_TOO_LONG: 'Use uma senha mais curta.',
  SLUG_IN_USE: 'Esse endereço já é de outra barbearia. Escolha outro.',
  INVALID_SLUG: 'No endereço, use só letras minúsculas, números e hífens.',
  DUPLICATE_SERVICE: 'Você já tem um serviço com esse nome.',
  OVERLAPPING_PERIODS: 'O intervalo precisa ficar dentro do horário de funcionamento.',
  INVALID_PERIOD: 'Confira os horários: a abertura vem antes do fechamento, em passos de 15 minutos.',
  REQUIRED_FIELD: 'Preencha todos os campos.',
};

export function problemCode(error: unknown): string {
  return error instanceof HttpErrorResponse ? (error.error?.code ?? '') : '';
}

export function problemText(error: unknown): string {
  const known = MESSAGES[problemCode(error)];
  if (known) return known;
  if (error instanceof HttpErrorResponse) {
    if (error.status === 429) return 'Muitas tentativas seguidas. Espere um minuto e tente de novo.';
    if (error.status === 0 || error.status >= 502) return 'Não conseguimos falar com o sistema. Confira se ele está aberto e tente de novo.';
    if (error.status === 401) return 'Sua sessão terminou. Entre de novo.';
  }
  return 'Algo deu errado do nosso lado. Tente de novo.';
}

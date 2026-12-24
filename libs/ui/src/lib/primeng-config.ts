import { definePreset } from '@primeuix/themes';

export type FdPreset = Parameters<typeof definePreset>[0];

/** Основной цвет совпадает с брендовым индиго, иначе кнопки расходятся с ссылками. */
export function fdPreset(base: FdPreset): FdPreset {
  return definePreset(base, {
    semantic: {
      primary: {
        50: '{indigo.50}',
        100: '{indigo.100}',
        200: '{indigo.200}',
        300: '{indigo.300}',
        400: '{indigo.400}',
        500: '{indigo.500}',
        600: '{indigo.600}',
        700: '{indigo.700}',
        800: '{indigo.800}',
        900: '{indigo.900}',
        950: '{indigo.950}',
      },
      colorScheme: {
        light: {
          primary: {
            color: '{indigo.600}',
            inverseColor: '#ffffff',
            hoverColor: '{indigo.700}',
            activeColor: '{indigo.800}',
          },
        },
        dark: {
          primary: {
            color: '{indigo.400}',
            inverseColor: '{indigo.950}',
            hoverColor: '{indigo.300}',
            activeColor: '{indigo.200}',
          },
        },
      },
    },
  });
}

/** Русские подписи PrimeNG: датапикер, фильтры, пустые состояния. */
export const RU_TRANSLATION = {
  firstDayOfWeek: 1,
  dayNames: [
    'воскресенье',
    'понедельник',
    'вторник',
    'среда',
    'четверг',
    'пятница',
    'суббота',
  ],
  dayNamesShort: ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'],
  dayNamesMin: ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'],
  monthNames: [
    'январь',
    'февраль',
    'март',
    'апрель',
    'май',
    'июнь',
    'июль',
    'август',
    'сентябрь',
    'октябрь',
    'ноябрь',
    'декабрь',
  ],
  monthNamesShort: [
    'янв',
    'фев',
    'мар',
    'апр',
    'май',
    'июн',
    'июл',
    'авг',
    'сен',
    'окт',
    'ноя',
    'дек',
  ],
  today: 'Сегодня',
  clear: 'Очистить',
  weekHeader: 'Нед',
  dateFormat: 'dd.mm.yy',
  chooseDate: 'Выбрать дату',
  chooseMonth: 'Выбрать месяц',
  chooseYear: 'Выбрать год',
  prevMonth: 'Предыдущий месяц',
  nextMonth: 'Следующий месяц',
  prevYear: 'Предыдущий год',
  nextYear: 'Следующий год',
  prevDecade: 'Предыдущее десятилетие',
  nextDecade: 'Следующее десятилетие',
  emptyFilterMessage: 'Ничего не найдено',
  emptySelectionMessage: 'Нет выбранного элемента',
  emptyMessage: 'Нет данных',
  searchMessage: 'Найдено: {0}',
  selectionMessage: 'Выбрано: {0}',
  noFilter: 'Без фильтра',
  contains: 'Содержит',
  equals: 'Равно',
  notEquals: 'Не равно',
  startsWith: 'Начинается с',
  endsWith: 'Заканчивается',
  cancel: 'Отмена',
  apply: 'Применить',
};

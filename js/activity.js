import { limits } from './config.js';

const timeFormat = new Intl.DateTimeFormat('es', {
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

export function createActivity(lists) {
  const entries = [];

  function render() {
    for (const list of lists) {
      list.replaceChildren(...entries.map(({ time, message }) => {
        const row = document.createElement('li');
        const stamp = document.createElement('time');
        stamp.dateTime = time.toISOString();
        stamp.textContent = timeFormat.format(time);
        const label = document.createElement('span');
        label.textContent = message;
        row.append(stamp, label);
        return row;
      }));
    }
  }

  return {
    add(message) {
      entries.unshift({ time: new Date(), message });
      if (entries.length > limits.activityLog) entries.pop();
      render();
    },
  };
}

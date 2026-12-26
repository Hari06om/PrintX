/** Runs tasks in turn, each after the one before has ended. A failed task does not stop the next. */
export function oneAtATime() {
  let last = Promise.resolve();
  return (task) => {
    const result = last.then(task);
    last = result.catch(() => {});
    return result;
  };
}

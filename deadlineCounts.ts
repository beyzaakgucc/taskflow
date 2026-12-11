type DeadlineTask = {
    status: string;
    dueDate: string | null;
};

// Bitmemiş görevleri teslim tarihine göre ikiye ayırır:
// - overdue: teslim tarihi geçmiş
// - upcoming: teslim tarihi bugün veya yarın (henüz geçmemiş)
export function getDeadlineCounts(
    tasks: DeadlineTask[],
    now: Date = new Date(),
) {
    const startOfDayAfterTomorrow = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 2,
    );

    let overdue = 0;
    let upcoming = 0;

    tasks.forEach((task) => {
        if (!task.dueDate || task.status === "DONE") return;

        const due = new Date(task.dueDate);

        if (due < now) {
            overdue += 1;
        } else if (due < startOfDayAfterTomorrow) {
            upcoming += 1;
        }
    });

    return { overdue, upcoming };
}

import { getDeadlineCounts } from "./deadlineCounts";

type Props = {
    tasks: Parameters<typeof getDeadlineCounts>[0];
};

// "Görevlerim" bağlantısının yanındaki rozetler:
// kırmızı = gecikmiş, turuncu = bugün/yarın teslim.
function DeadlineBadges({ tasks }: Props) {
    const { overdue, upcoming } = getDeadlineCounts(tasks);

    return (
        <>
            {overdue > 0 && (
                <span
                    className="nav-badge overdue"
                    title={`${overdue} gecikmiş görev`}
                >
                    {overdue}
                </span>
            )}

            {upcoming > 0 && (
                <span
                    className="nav-badge upcoming"
                    title={`${upcoming} görevin teslimi bugün/yarın`}
                >
                    {upcoming}
                </span>
            )}
        </>
    );
}

export default DeadlineBadges;

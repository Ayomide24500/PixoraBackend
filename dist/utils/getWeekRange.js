"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getSchoolWeekRange = getSchoolWeekRange;
function getSchoolWeekRange(date = new Date(), termStartDate) {
    const d = new Date(date);
    // Ensure we’re working with a copy of termStartDate
    const start = new Date(termStartDate);
    // Find the Monday of the current week (school weeks typically run Mon–Sun)
    const day = d.getDay(); // 0 = Sunday, 1 = Monday, ...
    const diffToMonday = d.getDate() - (day === 0 ? 6 : day - 1);
    const monday = new Date(d.setDate(diffToMonday));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const format = (dt) => dt.toISOString().split("T")[0];
    // Calculate school week number
    const diffInDays = Math.floor((monday.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    const schoolWeek = diffInDays < 0 ? 0 : Math.floor(diffInDays / 7) + 1;
    return {
        schoolWeek,
        weekRange: `${format(monday)} to ${format(sunday)}`,
    };
}

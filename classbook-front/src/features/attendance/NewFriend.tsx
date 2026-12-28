import {useAttendance} from "../../hooks/useAttendance.ts";
import {StudentAttendanceRow} from "../../components/attendance/StudentAttendanceRow.tsx";
import {useState} from "react";
import type {StudentAttendance, StudentInfo} from "../../constants/types.tsx";
import {StudentInfoModal} from "../../components/attendance/StudentInfoModal.tsx";
import {NewFriendCumulativeModal} from "../../components/attendance/NewFriendCumulativeModal.tsx";
import {apiFetch} from "../../hooks/api.ts";
import {DateSelector} from "../../components/common/DateSelector.tsx";
import {getInitialAttendanceDate, snapToSunday, isSaveExtraDate, isAttendanceDate} from "../../util/dateUtils.tsx";
import BackButton from "../../components/common/BackButton.tsx";

const NewFriend = () => {
    const {
        selectedDate,
        setSelectedDate,
        studentAttendances,
        toggleStudentAttendance,
        updateStudentAttendanceComment,
        submitAttendance,
        loading,
        serverOffsetMs,
        refreshStudents
    } = useAttendance({
        apiEndpoint: '/api/attendances/new-friend/sheet',
        initialDate: getInitialAttendanceDate()
    });

    // 성탄절 등 예외 날짜는 요일/마감시간 제한 없이 당일이면 저장 가능
    const extraDate = isSaveExtraDate(selectedDate);
    // 서버 시각 기준 당일 14:00 까지만 저장/수정 허용
    const cutoffMs = new Date(`${selectedDate}T14:00:00+09:00`).getTime();
    const afterCutoff = !extraDate && Date.now() + (serverOffsetMs ?? 0) >= cutoffMs;
    const isLocked = (!extraDate && new Date().getDay() !== 0)
        || selectedDate !== new Date().toLocaleDateString('en-CA')
        || afterCutoff;

    // 학생 정보 모달 상태
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [targetStudent, setTargetStudent] = useState<StudentInfo | null>(null);

    // 누적 통계 모달 상태
    const [isStatsModalOpen, setIsStatsModalOpen] = useState(false);

    const handleEditClick = async (student: StudentAttendance) => {
        try {
            const studentDetail = await apiFetch(`/api/attendances/student?id=${student.id}`);
            setTargetStudent(studentDetail);
            setIsModalOpen(true);
        } catch (error) {
            console.error("학생 정보 조회 실패:", error);
            alert("학생 상세 정보를 불러오는데 실패했습니다.");
        }
    };

    // 새친구 추가 버튼 클릭 시
    const handleAddClick = () => {
        setTargetStudent(null); // null이면 추가 모드
        setIsModalOpen(true);
    };

    return (
        <div className="content">
            <div className="header-buttons">
                <BackButton />
                <button
                    className="stats-button"
                    onClick={() => setIsStatsModalOpen(true)}
                >
                    누적 통계
                </button>
            </div>

            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
                <h4>새친구 관리</h4>
                <button
                    onClick={handleAddClick}
                    style={{
                        padding: '5px 10px',
                        background: '#007bff',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px'
                    }}
                >
                    + 추가
                </button>
            </div>

            <DateSelector
                selectedDate={selectedDate}
                onChange={(d) => {
                    if (!isAttendanceDate(d)) {
                        alert('일요일만 선택이 가능합니다.');
                        setSelectedDate(snapToSunday(d));
                    } else {
                        setSelectedDate(d);
                    }
                }}
            />

            {loading ? (
                <div style={{ padding: '40px', textAlign: 'center', color: '#adb5bd' }}>불러오는 중...</div>
            ) : isLocked ? (
                <div style={{
                    marginTop: '12px',
                    padding: '30px 20px',
                    backgroundColor: '#f1f3f5',
                    borderRadius: '10px',
                    border: '1px solid #dee2e6',
                    textAlign: 'center',
                    color: '#868e96',
                    lineHeight: '1.8',
                }}>
                    <div style={{ fontSize: '15px', fontWeight: '600', marginBottom: '6px' }}>
                        {afterCutoff && selectedDate === new Date().toLocaleDateString('en-CA')
                            ? '오후 2시가 지나 저장할 수 없습니다.'
                            : '저장은 당일 오후 2시까지만 가능합니다.'}
                    </div>
                    <div style={{ fontSize: '13px' }}>
                        수정이 필요한 경우 관리자에게 문의하세요.
                    </div>
                </div>
            ) : (
                <>
                    <div className="student-list">
                        {studentAttendances.map((studentCheck) => (
                            <StudentAttendanceRow
                                key={studentCheck.id}
                                studentCheck={studentCheck}
                                onToggle={toggleStudentAttendance}
                                onCommentChange={updateStudentAttendanceComment}
                                sheetDate={selectedDate}
                                renderRightAction={(s) => (
                                    <button
                                        onClick={() => handleEditClick(s)}
                                        style={{
                                            padding: '10px', background: '#6c757d', color: 'white',
                                            border: 'none', borderRadius: '5px', cursor: 'pointer'
                                        }}
                                    >
                                        ⚙️
                                    </button>
                                )}
                            />
                        ))}
                    </div>
                    <hr style={{margin: '20px 0'}}/>
                    <button className="submit-btn" onClick={submitAttendance}>
                        저장하기
                    </button>
                </>
            )}

            <StudentInfoModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                mode="newFriend"
                studentInfo={targetStudent}
                onSave={async (data) => {
                    try {
                        // id가 있으면 기존 학생 수정(PUT), 없으면 새친구 추가(POST)
                        const isEdit = !!data.id;
                        const method = isEdit ? 'PUT' : 'POST';
                        const url = '/api/attendances/new-friend';
                        // 백엔드(EditStudentInfo)는 수정 사유를 comments 로 받음 → editReason 매핑
                        const { editReason, ...rest } = data;
                        // apiFetch 는 응답 실패(예: 번호 중복 409)를 서버 메시지와 함께 throw 함
                        await apiFetch(url, {
                            method: method,
                            headers: {'Content-Type': 'application/json'},
                            body: JSON.stringify({ ...rest, comments: editReason }),
                        });
                        alert(isEdit ? '정보가 수정되었습니다.' : '새친구가 등록되었습니다.');
                        setIsModalOpen(false);
                        // 명단만 갱신 (저장 전 체크한 출석은 유지)
                        refreshStudents();
                    } catch (error) {
                        console.error("학생 정보 저장 실패:", error);
                        // 번호 중복 등 서버가 내려준 메시지를 그대로 노출
                        alert(error instanceof Error && error.message ? error.message : "저장에 실패했습니다. 다시 시도해주세요.");
                    }
                }}
            />

            <NewFriendCumulativeModal
                isOpen={isStatsModalOpen}
                onClose={() => setIsStatsModalOpen(false)}
            />
        </div>
    );
};

export default NewFriend;
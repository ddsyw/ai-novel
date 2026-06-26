export function ProjectForm() {
  return (
    <form className="panel">
      <label>
        作品标题
        <input name="title" defaultValue="逆天改命从杂役开始" />
      </label>
      <label>
        题材梗概
        <textarea name="premise" defaultValue="杂役觉醒残卷系统，在宗门大比前逆袭。" />
      </label>
      <button type="button">创建项目</button>
    </form>
  );
}

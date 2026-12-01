interface Props {
  projectCount: number;
}

function PageHeader({ projectCount }: Props) {
  return (
    <div className="page-header">
      <div>
        <span className="eyebrow">
          {String(projectCount).padStart(2, "0")} IN PROGRESS
        </span>

        <h1>YOUR PROJECTS</h1>
      </div>
    </div>
  );
}

export default PageHeader;

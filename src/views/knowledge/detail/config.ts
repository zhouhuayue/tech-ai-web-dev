const documentColumns = [
    { title: '名称', dataIndex: 'fileName', key: 'fileName' },
    { title: '字符数', dataIndex: 'fileSize', key: 'fileSize', sorter: false, align: 'center'},
    { title: '分段数', dataIndex: 'paragraphNumber', key: 'paragraphNumber', sorter: false, align: 'center' },
    { title: '文件状态', dataIndex: 'status', key: 'status', align: 'center' },
    // { title: '启动状态', dataIndex: 'isPrivate', key: 'isPrivate' },
    { title: '更新时间', dataIndex: 'lastAccessedTime', key: 'lastAccessedTime', sorter: false },
    { title: '操作', key: 'action', fixed: 'right', width: 150, align: 'center' }
]

const questionColumns = [
    { title: '问题', dataIndex: 'content', key: 'content', width: '42%' },
    { title: '关联分段数', dataIndex: 'paragraphNumber', key: 'paragraphNumber', width: '14%', align: 'center' },
    { title: '创建时间', dataIndex: 'creationTime', key: 'creationTime', width: '17%', sorter: false },
    { title: '更新时间', dataIndex: 'updateTime', key: 'updateTime', width: '17%', sorter: false },
    { title: '操作', key: 'action', fixed: 'right', width: 150, align: 'center' }
]

export { documentColumns, questionColumns, }
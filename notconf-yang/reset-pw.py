"""把 netconf-server 密码和 ietf-system 密码都重置为 admin/admin"""
from sysrepo.connection import SysrepoConnection

NETCONF_SERVER_PW = (
    "/ietf-netconf-server:netconf-server"
    "/listen/endpoints/endpoint[name='default-ssh']"
    "/ssh/ssh-server-parameters"
    "/client-authentication/users/user[name='admin']/password"
)
SYSTEM_PW = "/ietf-system:system/authentication/user[name='admin']/password"

conn = SysrepoConnection()
sess = conn.start_session("running")

# 1. 重置 ietf-system(应用层密码,改完会被 pw-sync 同步走)
sess.set_item(SYSTEM_PW, "$0$admin")
sess.apply_changes()
print("ietf-system admin 密码已重置为 admin")

# 2. 重置 ietf-netconf-server(SSH 登录密码,直接生效)
sess.set_item(NETCONF_SERVER_PW, "$0$admin")
sess.apply_changes()
print("ietf-netconf-server admin 密码已重置为 admin")

# 检查(注意:sysrepo bindings 里 value 是属性,不是方法)
val = sess.get_item(NETCONF_SERVER_PW)
print(f"netconf-server 密码当前值: {val.value}")

sess.stop()
conn.disconnect()

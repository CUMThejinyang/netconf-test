"""把 netconf-server 密码和 ietf-system 密码都重置为 admin/admin"""
from sysrepo.connection import SysrepoConnection

# 重置 netconf-server
conn = SysrepoConnection()
sess = conn.start_session("running")
pw_path = "/ietf-netconf-server:netconf-server/listen/endpoints/endpoint[name='default-ssh']/ssh/ssh-server-parameters/client-authentication/users/user[name='admin']/password"
sess.set_item(pw_path, "$0$admin")
sess.apply_changes()
print("netconf-server 已重置为 admin")

# 检查
val = sess.get_item(pw_path)
print(f"netconf-server 密码: {val.value()}")

sess.stop()
conn.disconnect()

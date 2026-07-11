"""检查两个数据库的密码是否一致"""
from sysrepo.connection import SysrepoConnection

conn = SysrepoConnection()
sess = conn.start_session("running")

# netconf-server admin 密码
pw_path = '/ietf-netconf-server:netconf-server/listen/endpoints/endpoint[name="default-ssh"]/ssh/ssh-server-parameters/client-authentication/users/user[name="admin"]/password'
val = sess.get_item(pw_path)
pw = val.value if val else "N/A"
print(f"netconf-server password: {pw}")

# ietf-system admin 密码
sys_path = '/ietf-system:system/authentication/user[name="admin"]/password'
val2 = sess.get_item(sys_path)
pw2 = val2.value if val2 else "N/A"
print(f"ietf-system password:    {pw2}")

print()
print(f"两库一致: {pw == pw2}")

if pw == pw2 and pw != "$0$admin":
    print(f"\n✅ 插件同步正常工作! 密码已改为: {pw}")
    print("✅ 你的 Java 代码发 ietf-system 报文,SSH 密码也会跟着变!")
elif pw == pw2:
    print("\n两个数据库一致,但密码是默认 admin(尚未测试)")

sess.stop()
conn.disconnect()

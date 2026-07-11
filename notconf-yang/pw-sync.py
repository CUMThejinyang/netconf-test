"""
ietf-system → ietf-netconf-server 密码同步守护进程(v3)

使用 sysrepo Python API 订阅 ietf-system 变更,事件驱动,零轮询。
 
用法(容器内): python3 /yang-modules/pw-sync.py &
"""
import logging
import time
import signal
import re
from sysrepo.connection import SysrepoConnection

LOG_PATH = "/tmp/pw-sync.log"
logging.basicConfig(
    filename=LOG_PATH,
    level=logging.DEBUG,
    format="[pw-sync] %(asctime)s %(levelname)s %(message)s"
)
LOG = logging.getLogger("pw-sync")

running = True

def on_module_change(xpath, event_id, changes, private_data):
    """ietf-system 变更回调"""
    LOG.info("回调触发! event=%s", xpath)

    users_passwords = {}
    for chg in (changes or []):
        # ★ chg.xpath 是属性,不是方法
        chg_xpath = chg.xpath
        LOG.debug("  change: %s", chg_xpath)
        if "/password" not in str(chg_xpath):
            LOG.debug("    skip(not password)")
            continue
        match = re.search(r"user\[name='([^']+)'\]", str(chg_xpath))
        if not match:
            LOG.debug("    skip(no username)")
            continue
        username = match.group(1)
        # Change 对象的属性: value(新值), prev_val(旧值,仅 Modified 有)
        password = chg.value if chg.value else None
        users_passwords[username] = password
        LOG.info("  检测到 %s 密码变更: ***", username)

    if not users_passwords:
        LOG.info("无密码变更,跳过")
        return

    LOG.info("检测到密码变更: %s", {k: "***" for k in users_passwords})
    _sync_to_netconf(users_passwords)

def _sync_to_netconf(users_passwords):
    """同步到 ietf-netconf-server"""
    conn = SysrepoConnection()
    edit_sess = conn.start_session("running")
    try:
        for username, password in users_passwords.items():
            if not password:
                continue
            pw_xpath = (
                f"/ietf-netconf-server:netconf-server"
                f"/listen/endpoints/endpoint[name='default-ssh']"
                f"/ssh/ssh-server-parameters"
                f"/client-authentication/users"
                f"/user[name='{username}']/password"
            )
            edit_sess.set_item(pw_xpath, password)
            LOG.info("  -> %s 密码已设置", username)

        edit_sess.apply_changes()
        LOG.info("  -> apply_changes 成功 ✓")
    except Exception:
        LOG.exception("同步异常")
    finally:
        edit_sess.stop()
        conn.disconnect()

def signal_handler(sig, frame):
    global running
    LOG.info("收到信号 %s", sig)
    running = False

def main():
    global running
    signal.signal(signal.SIGTERM, signal_handler)
    signal.signal(signal.SIGINT, signal_handler)

    LOG.info("=" * 50)
    LOG.info("密码同步守护进程启动(v3)")
    LOG.info("监听: ietf-system/authentication/user/*/password")
    LOG.info("同步: → ietf-netconf-server/user/*/password")

    conn = SysrepoConnection()
    sess = conn.start_session("running")

    try:
        sess.subscribe_module_change(
            module="ietf-system",
            xpath=None,
            callback=on_module_change,
            priority=0,
            done_only=True,
        )
        LOG.info("订阅成功,等待 ietf-system 变更...")

        while running:
            time.sleep(1)

    except Exception as e:
        LOG.exception("订阅失败")
        print(f"失败: {e}", file=sys.stderr)
        raise
    finally:
        sess.stop()
        conn.disconnect()
        LOG.info("已退出")

if __name__ == "__main__":
    main()

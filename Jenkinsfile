// moondrop-admin-v2 测试环境部署：Windows Agent 上构建，Linux 节点打包 dist -> 上传 -> 解压切换
// Jenkins Job 用 "Pipeline script from SCM"，Script Path 填 Jenkinsfile
// 前置：Jenkins 中存在 label 为 windows 的 Windows Agent，且原 Linux 节点已打上 linux 标签
pipeline {
  // 除构建阶段外，其余阶段都在 Linux 容器节点执行
  agent { label 'linux' }

  options {
    timestamps()
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '30'))
    // 不覆盖 Windows 工作副本，直接构建目录下的当前代码（与原先本地手工构建一致）
    skipDefaultCheckout(true)
  }

  environment {
    SRC_DIR             = '/workspace/moondrop-admin-v2'
    DEPLOY_DIR          = '/home/test-env/moondrop-admin-new'
    DEPLOY_HOST         = '47.0.0.0'                                     // 改成阿里云服务器 IP
    HEALTH_URL          = 'https://test-admin.moondroplab.tech/new/a'
    HEALTH_FALLBACK_URL = 'http://127.0.0.1:9000/new/a'                  // 服务器无法回环访问公网域名时用这个
    COMMIT_URL          = 'http://127.0.0.1:9000/new/commit.txt'         // 用于核对线上版本
    KEEP                = '5'
    PKG                 = "moondrop-admin-v2-${BUILD_NUMBER}.tar.gz"
  }

  stages {
    stage('构建（Windows Agent）') {
      agent {
        node {
          label 'windows'
          // Windows 侧工程目录，构建产物 dist 与 SRC_DIR 挂载的是同一个目录
          customWorkspace 'C:\\phpstudy_pro\\WWW\\nodejs\\moondrop-admin-v2'
        }
      }
      steps {
        // 直接复用本地已装好的 node_modules，不做安装：避免删除被 dev server 占用的文件，也省掉每次几分钟的安装
        bat 'chcp 65001 > nul && npm run build:test'
      }
    }

    stage('校验 dist') {
      steps {
        sh '''
          test -f "$SRC_DIR/dist/index.html" || {
            echo "没有找到 $SRC_DIR/dist/index.html，构建阶段可能失败，或 SRC_DIR 与 Windows 工程目录不是同一个挂载"; exit 1; }
          test -f "$SRC_DIR/dist/commit.txt" || echo "警告：dist 里没有 commit.txt，可能不是最新构建"
          ls -lh "$SRC_DIR/dist" | head -5
        '''
      }
    }

    stage('打包 dist') {
      steps {
        sh '''
          tar -czf "$PKG" -C "$SRC_DIR/dist" .
          ls -lh "$PKG"
        '''
      }
    }

    stage('上传到服务器') {
      steps {
        withCredentials([sshUserPrivateKey(credentialsId: 'aliyun-test-ssh', keyFileVariable: 'SSH_KEY', usernameVariable: 'SSH_USER')]) {
          sh '''
            scp -i "$SSH_KEY" -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
              "$PKG" "$SRC_DIR/deploy/deploy-dist.sh" "$SSH_USER@$DEPLOY_HOST:/tmp/"
          '''
        }
      }
    }

    stage('备份并切换') {
      steps {
        withCredentials([sshUserPrivateKey(credentialsId: 'aliyun-test-ssh', keyFileVariable: 'SSH_KEY', usernameVariable: 'SSH_USER')]) {
          sh '''
            ssh -i "$SSH_KEY" -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
              "$SSH_USER@$DEPLOY_HOST" \
              "APP_DIR='$DEPLOY_DIR' HEALTH_URL='$HEALTH_URL' HEALTH_FALLBACK_URL='$HEALTH_FALLBACK_URL' KEEP='$KEEP' bash /tmp/deploy-dist.sh /tmp/$PKG"
          '''
        }
      }
    }

    stage('确认线上版本') {
      steps {
        withCredentials([sshUserPrivateKey(credentialsId: 'aliyun-test-ssh', keyFileVariable: 'SSH_KEY', usernameVariable: 'SSH_USER')]) {
          sh '''
            echo '--- 本地 dist/commit.txt ---'
            head -3 "$SRC_DIR/dist/commit.txt" 2>/dev/null || true
            echo '--- 线上 commit.txt ---'
            ssh -i "$SSH_KEY" -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null \
              "$SSH_USER@$DEPLOY_HOST" "curl -fsS '$COMMIT_URL' | head -3" || echo '（读取失败，可忽略）'
          '''
        }
      }
    }
  }

  post {
    failure {
      echo "部署失败：服务器上的 dist.prev 会自动回滚；历史备份在 ${DEPLOY_DIR}/backups/dist"
    }
    always {
      sh 'rm -f "$PKG" || true'
    }
  }
}

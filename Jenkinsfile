// moondrop-admin-v2 测试环境部署：本地 npm run build:test 后，Jenkins 只负责打包 dist -> 上传 -> 解压切换
pipeline {
  agent any

  options {
    timestamps()
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '30'))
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
    stage('校验本地 dist') {
      steps {
        sh '''
          test -f "$SRC_DIR/dist/index.html" || {
            echo "没有找到 $SRC_DIR/dist/index.html，请先在本地执行 npm run build:test"; exit 1; }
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
